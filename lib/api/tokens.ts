/**
 * Token store. The rationale and trade-off are in the README ("Session and tokens").
 *
 * - The access token (JWT, 15 minutes) lives in memory and in sessionStorage:
 *   it is per tab and is deleted when the tab closes. It is written to
 *   sessionStorage because of page reloads: if it lived only in memory, every
 *   reload would spend the refresh token (see below).
 * - The refresh token lives in localStorage so the session survives closing
 *   the tab. It is SINGLE-USE: the API issues a new one on every refresh and
 *   treats a second use of an old token as an attack, closing all sessions.
 *   So the less it is spent the better (a refresh whose response is cut off
 *   leaves the token spent on the server but stale in the browser).
 *
 * This module is independent of React; the client (client.ts) and the session
 * provider (lib/auth) read from here.
 */

const REFRESH_KEY = "tripwise-refresh-token";
const ACCESS_KEY = "tripwise-access-token";

/** The token counts as "stale" this long before expiry, so it does not expire while a request is in flight. */
const EXPIRY_MARGIN_MS = 30_000;

type AccessToken = { token: string; expiresAt: number };

/** undefined: sessionStorage has not been read yet. */
let access: AccessToken | null | undefined;

/** Those notified when the client drops the session (refresh rejected). */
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

/** Whether there is an access token with a safe margin left before it expires. */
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
  /** Expiry of the access token (ISO 8601). */
  expiresAt: string;
}): void {
  const expiresAt = Date.parse(tokens.expiresAt);
  // If the expiry cannot be parsed the token counts as stale right away; the first request refreshes it.
  access = { token: tokens.accessToken, expiresAt: Number.isNaN(expiresAt) ? 0 : expiresAt };
  try {
    window.sessionStorage.setItem(ACCESS_KEY, JSON.stringify(access));
    window.localStorage.setItem(REFRESH_KEY, tokens.refreshToken);
  } catch {
    // storage unavailable: the session only lasts for this page load
  }
}

export function clearTokens(): void {
  access = null;
  try {
    window.sessionStorage.removeItem(ACCESS_KEY);
    window.localStorage.removeItem(REFRESH_KEY);
  } catch {
    // storage unavailable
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

/** Notifies when the user signs out in another tab (the refresh token is removed). */
export function onRefreshTokenRemoved(listener: () => void): () => void {
  const handler = (event: StorageEvent) => {
    if (event.key === REFRESH_KEY && event.newValue === null) listener();
  };
  window.addEventListener("storage", handler);
  return () => window.removeEventListener("storage", handler);
}
