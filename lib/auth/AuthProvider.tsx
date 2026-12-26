"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  getMe,
  login as loginRequest,
  logout as logoutRequest,
  refreshSession,
  register as registerRequest,
  type AuthResponse,
  type LoginRequest,
  type RegisterRequest,
  type Role,
  type User,
} from "@/lib/api";
import {
  clearTokens,
  getRefreshToken,
  hasFreshAccessToken,
  onRefreshTokenRemoved,
  onSessionLost,
  setTokens,
} from "@/lib/api/tokens";

/**
 * "loading": sayfa yeni açıldı, saklı yenileme belirteciyle oturum geri
 * yükleniyor. Rota koruması bu sırada yönlendirme yapmaz, iskelet gösterir.
 */
export type AuthStatus = "loading" | "authenticated" | "anonymous";

type AuthContextValue = {
  status: AuthStatus;
  user: User | null;
  /**
   * Kullanıcı bu sayfa yüklemesinde kendi isteğiyle çıkış yaptı. Rota koruması
   * bu durumda giriş sayfasına değil ana sayfaya yönlendirir.
   */
  signedOut: boolean;
  login: (body: LoginRequest) => Promise<User>;
  register: (body: RegisterRequest) => Promise<User>;
  logout: () => Promise<void>;
  /** Kullanıcı verilen rollerden en az birine sahip mi. */
  hasRole: (...roles: Role[]) => boolean;
};

const AuthContext = createContext<AuthContextValue | null>(null);

type State = { status: AuthStatus; user: User | null; signedOut: boolean };

const ANONYMOUS: State = { status: "anonymous", user: null, signedOut: false };

/** Oturum durumunu tutar; kabukta bir kez sarılır, bileşenler `useAuth()` çağırır. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: "loading", user: null, signedOut: false });

  // Sayfa açılışı: saklı belirteçlerle oturumu geri yükle.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      let user: User | null = null;
      if (hasFreshAccessToken()) {
        // Sayfa yenilendi, erişim belirteci hâlâ geçerli: yenileme belirtecini
        // harcamadan kullanıcıyı sor (401 gelirse istemci kendisi yeniler).
        try {
          user = await getMe();
        } catch {
          // API'ye ulaşılamadı ya da oturum reddedildi: anonim devam et.
        }
      } else if (getRefreshToken()) {
        // Yeni sekme ya da süresi dolmuş belirteç: yenileme yanıtı kullanıcıyı da taşır.
        user = (await refreshSession())?.user ?? null;
      }
      if (!cancelled) setState(user ? { status: "authenticated", user, signedOut: false } : ANONYMOUS);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Yenileme başarısız olursa (istemci katmanı haber verir) ya da başka bir
  // sekmede çıkış yapılırsa bu sekme de anonim duruma geçer.
  useEffect(() => {
    const drop = () => setState(ANONYMOUS);
    const offLost = onSessionLost(drop);
    const offRemoved = onRefreshTokenRemoved(() => {
      clearTokens();
      drop();
    });
    return () => {
      offLost();
      offRemoved();
    };
  }, []);

  const establish = useCallback((response: AuthResponse): User => {
    setTokens(response);
    setState({ status: "authenticated", user: response.user, signedOut: false });
    return response.user;
  }, []);

  const login = useCallback(
    async (body: LoginRequest) => establish(await loginRequest(body)),
    [establish],
  );

  const register = useCallback(
    async (body: RegisterRequest) => establish(await registerRequest(body)),
    [establish],
  );

  const logout = useCallback(async () => {
    const refreshToken = getRefreshToken();
    try {
      if (refreshToken) await logoutRequest(refreshToken);
    } catch {
      // Sunucuya ulaşılamasa da bu tarayıcıdaki oturum kapatılır.
    } finally {
      clearTokens();
      setState({ ...ANONYMOUS, signedOut: true });
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      ...state,
      login,
      register,
      logout,
      hasRole: (...roles) => !!state.user && roles.some((role) => state.user!.roles.includes(role)),
    }),
    [state, login, register, logout],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth, <AuthProvider> içinde kullanılmalı");
  return ctx;
}
