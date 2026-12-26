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
 * "loading": the page has just opened and the session is being restored with the
 * stored refresh token. Meanwhile the route guard does not redirect, it shows a skeleton.
 */
export type AuthStatus = "loading" | "authenticated" | "anonymous";

type AuthContextValue = {
  status: AuthStatus;
  user: User | null;
  /**
   * The user signed out on their own during this page load. In that case the route
   * guard redirects to the home page, not to the login page.
   */
  signedOut: boolean;
  login: (body: LoginRequest) => Promise<User>;
  register: (body: RegisterRequest) => Promise<User>;
  logout: () => Promise<void>;
  /** Whether the user has at least one of the given roles. */
  hasRole: (...roles: Role[]) => boolean;
};

const AuthContext = createContext<AuthContextValue | null>(null);

type State = { status: AuthStatus; user: User | null; signedOut: boolean };

const ANONYMOUS: State = { status: "anonymous", user: null, signedOut: false };

/** Holds the session state; wrapped once in the shell, components call `useAuth()`. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: "loading", user: null, signedOut: false });

  // Page load: restore the session from the stored tokens.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      let user: User | null = null;
      if (hasFreshAccessToken()) {
        // The page was reloaded and the access token is still valid: fetch the user without
        // spending the refresh token (on a 401 the client refreshes by itself).
        try {
          user = await getMe();
        } catch {
          // The API was unreachable or the session was rejected: continue as anonymous.
        }
      } else if (getRefreshToken()) {
        // New tab or expired token: the refresh response carries the user as well.
        user = (await refreshSession())?.user ?? null;
      }
      if (!cancelled) setState(user ? { status: "authenticated", user, signedOut: false } : ANONYMOUS);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // If the refresh fails (the client layer reports it) or the user signs out in
  // another tab, this tab becomes anonymous too.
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
      // Even if the server is unreachable, the session in this browser is closed.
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
