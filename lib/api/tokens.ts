/**
 * Belirteç deposu.
 *
 * - Erişim belirteci (JWT) yalnızca bellekte durur: sayfa yenilenince kaybolur,
 *   localStorage'a hiç yazılmaz; XSS ile çalınsa bile ömrü kısadır.
 * - Yenileme belirteci localStorage'da durur ki oturum sayfa yenilemesinden ve
 *   sekme kapanmasından sonra sürsün. Gerekçe ve ödünleşim README'de.
 *
 * Bu modül React'ten bağımsızdır; istemci (client.ts) ve oturum sağlayıcısı
 * (lib/auth) buradan okur.
 */

const REFRESH_KEY = "tripwise-refresh-token";

let accessToken: string | null = null;

/** Oturum istemci tarafından düşürüldüğünde (yenileme başarısız) haber verilenler. */
const sessionLostListeners = new Set<() => void>();

export function getAccessToken(): string | null {
  return accessToken;
}

export function getRefreshToken(): string | null {
  try {
    return window.localStorage.getItem(REFRESH_KEY);
  } catch {
    return null;
  }
}

export function setTokens(tokens: { accessToken: string; refreshToken: string }): void {
  accessToken = tokens.accessToken;
  try {
    window.localStorage.setItem(REFRESH_KEY, tokens.refreshToken);
  } catch {
    // depolama kapalı: oturum yalnızca bu sayfa yüklemesi boyunca sürer
  }
}

export function clearTokens(): void {
  accessToken = null;
  try {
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
