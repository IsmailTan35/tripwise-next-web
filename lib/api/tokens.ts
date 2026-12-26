/**
 * Belirteç deposu. Gerekçe ve ödünleşim README'de ("Oturum ve belirteçler").
 *
 * - Erişim belirteci (JWT, 15 dakika) bellekte ve sessionStorage'da durur:
 *   sekmeye özeldir, sekme kapanınca silinir. sessionStorage'a yazılmasının
 *   nedeni sayfa yenilemesidir: yalnızca bellekte dursaydı her yenilemede
 *   yenileme belirteci harcanırdı (aşağıya bakın).
 * - Yenileme belirteci localStorage'da durur ki oturum sekme kapanınca da
 *   sürsün. TEK KULLANIMLIKTIR: API her yenilemede yenisini verir ve eski bir
 *   belirtecin ikinci kullanımını saldırı sayıp tüm oturumları kapatır. Bu
 *   yüzden ne kadar az harcanırsa o kadar iyi (yanıtı yarıda kesilen bir
 *   yenileme, belirteci sunucuda harcanmış ama tarayıcıda eski bırakır).
 *
 * Bu modül React'ten bağımsızdır; istemci (client.ts) ve oturum sağlayıcısı
 * (lib/auth) buradan okur.
 */

const REFRESH_KEY = "tripwise-refresh-token";
const ACCESS_KEY = "tripwise-access-token";

/** Bitişe bu kadar kala belirteç "bayat" sayılır; istek yoldayken dolmasın diye. */
const EXPIRY_MARGIN_MS = 30_000;

type AccessToken = { token: string; expiresAt: number };

/** undefined: sessionStorage henüz okunmadı. */
let access: AccessToken | null | undefined;

/** Oturum istemci tarafından düşürüldüğünde (yenileme reddedildi) haber verilenler. */
const sessionLostListeners = new Set<() => void>();

function readAccess(): AccessToken | null {
  if (access !== undefined) return access;
  try {
    const parsed = JSON.parse(window.sessionStorage.getItem(ACCESS_KEY) ?? "null") as unknown;
    const candidate = parsed as Partial<AccessToken> | null;
    access =
      candidate && typeof candidate.token === "string" && typeof candidate.expiresAt === "number"
        ? { token: candidate.token, expiresAt: candidate.expiresAt }
        : null;
  } catch {
    access = null;
  }
  return access;
}

export function getAccessToken(): string | null {
  return readAccess()?.token ?? null;
}

/** Erişim belirteci var ve bitişine güvenli bir pay kalmış mı. */
export function hasFreshAccessToken(): boolean {
  const current = readAccess();
  return !!current && current.expiresAt - EXPIRY_MARGIN_MS > Date.now();
}

export function getRefreshToken(): string | null {
  try {
    return window.localStorage.getItem(REFRESH_KEY);
  } catch {
    return null;
  }
}

export function setTokens(tokens: {
  accessToken: string;
  refreshToken: string;
  /** Erişim belirtecinin bitişi (ISO 8601). */
  expiresAt: string;
}): void {
  const expiresAt = Date.parse(tokens.expiresAt);
  // Bitiş okunamazsa belirteç hemen bayat sayılır; ilk istek yeniler.
  access = { token: tokens.accessToken, expiresAt: Number.isNaN(expiresAt) ? 0 : expiresAt };
  try {
    window.sessionStorage.setItem(ACCESS_KEY, JSON.stringify(access));
    window.localStorage.setItem(REFRESH_KEY, tokens.refreshToken);
  } catch {
    // depolama kapalı: oturum yalnızca bu sayfa yüklemesi boyunca sürer
  }
}

export function clearTokens(): void {
  access = null;
  try {
    window.sessionStorage.removeItem(ACCESS_KEY);
    window.localStorage.removeItem(REFRESH_KEY);
  } catch {
    // depolama kapalı
  }
}

export function onSessionLost(listener: () => void): () => void {
  sessionLostListeners.add(listener);
  return () => {
    sessionLostListeners.delete(listener);
  };
}

export function notifySessionLost(): void {
  sessionLostListeners.forEach((listener) => listener());
}

/** Başka bir sekmede çıkış yapılırsa (yenileme belirteci silinirse) haber verir. */
export function onRefreshTokenRemoved(listener: () => void): () => void {
  const handler = (event: StorageEvent) => {
    if (event.key === REFRESH_KEY && event.newValue === null) listener();
  };
  window.addEventListener("storage", handler);
  return () => window.removeEventListener("storage", handler);
}
