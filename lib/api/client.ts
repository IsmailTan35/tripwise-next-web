/**
 * The shared layer that talks to the TripWise API. Domain files (auth.ts, trips.ts,
 * reservations.ts ...) use only the `api.get/post/put/delete` helpers
 * defined here; they never call `fetch` directly.
 *
 * What this layer takes care of:
 *  - the base address (NEXT_PUBLIC_API_URL) and building the query string,
 *  - the `Authorization: Bearer <jwt>` header,
 *  - refreshing an expired access token; on a 401, refreshing ONCE and retrying the request
 *    (a single refresh call across concurrent requests and across tabs),
 *  - converting ProblemDetails bodies and network errors into one type (ApiError),
 *  - the `Idempotency-Key` header,
 *  - routing the request to the mock layer when NEXT_PUBLIC_API_MOCK=1 (pages cannot tell the difference).
 */

import type { AuthResponse } from "./auth";
import { ApiError, errorFromResponse, isAbortError } from "./errors";
import { setReachability } from "./reachability";
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  hasFreshAccessToken,
  notifySessionLost,
  setTokens,
} from "./tokens";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5080").replace(
  /\/+$/,
  "",
);

export const API_MOCK = process.env.NEXT_PUBLIC_API_MOCK === "1";

export type QueryValue = string | number | boolean | null | undefined;
export type Query = Record<string, QueryValue>;

export type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** Empty, null and undefined values are left out of the query string. */
  query?: Query;
  /** Body to send as JSON. */
  body?: unknown;
  signal?: AbortSignal;
  /** false: no Authorization header is added and no refresh is attempted on a 401 (login, register, refresh). */
  auth?: boolean;
  /** The `Idempotency-Key` header; see newIdempotencyKey(). */
  idempotencyKey?: string;
};

function buildUrl(path: string, query?: Query): string {
  if (!query) return `${API_URL}${path}`;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === null || value === undefined || value === "") continue;
    params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${API_URL}${path}?${qs}` : `${API_URL}${path}`;
}

/**
 * Transport: the real `fetch` or the mock layer. Both return a `Response`,
 * so the auth header, the 401 refresh and the error conversion run through the
 * same code with mock data too. The dynamic import splits the mock layer into a
 * separate chunk; with the mode off the browser never downloads that chunk.
 */
async function transport(url: string, init: RequestInit): Promise<Response> {
  if (API_MOCK) {
    const { mockFetch } = await import("./mock");
    return mockFetch(url, init);
  }
  return fetch(url, init);
}

async function send(path: string, options: RequestOptions, token: string | null): Promise<Response> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.idempotencyKey) headers["Idempotency-Key"] = options.idempotencyKey;

  try {
    const res = await transport(buildUrl(path, options.query), {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
      cache: "no-store",
    });
    setReachability("online");
    return res;
  } catch (err) {
    if (isAbortError(err)) throw err;
    // fetch rejects only on a network-level failure (API down, DNS, CORS).
    setReachability("offline");
    throw new ApiError(0, null);
  }
}

/** Concurrent refresh requests in the same tab share a single call. */
let refreshInFlight: Promise<AuthResponse | null> | null = null;

const REFRESH_LOCK = "tripwise-auth-refresh";

/**
 * Cross-tab lock. The refresh token is single-use and shared by all tabs
 * through localStorage; if two tabs use the same token at the same time,
 * the API treats the second use as a stolen token and closes ALL of the
 * user's sessions. A Web Locks lock queues the refreshes; the tab whose turn
 * comes reads the CURRENT token from storage. Without lock support (old
 * browser, insecure origin) only the in-tab deduplication remains.
 */
function withRefreshLock<T>(task: () => Promise<T>): Promise<T> {
  const locks = typeof navigator === "undefined" ? undefined : navigator.locks;
  // The lib.dom type infers the return as Promise<Promise<T>>; it flattens at runtime.
  return locks ? (locks.request(REFRESH_LOCK, task) as Promise<T>) : task();
}

async function rotateTokens(): Promise<AuthResponse | null> {
  // Read AFTER taking the lock: another tab may have rotated the token while we waited.
  const refreshToken = getRefreshToken();
  if (!refreshToken) return null;
  let res: Response;
  try {
    res = await send("/api/auth/refresh", { method: "POST", body: { refreshToken } }, null);
  } catch {
    return null;
  }
  if (res.status === 400 || res.status === 401) {
    // The token is invalid, expired or revoked: the session is over.
    clearTokens();
    notifySessionLost();
    return null;
  }
  // 429 and 5xx are transient: the token is kept, this request counts as failed.
  if (!res.ok) return null;
  const tokens = (await res.json()) as AuthResponse;
  setTokens(tokens);
  return tokens;
}

/**
 * Gets a new token pair with the refresh token; returns null on failure.
 * If the token is rejected the session is dropped; on a network error or a
 * transient server error the token is kept so the session survives once the API is back.
 *
 * Uniqueness has two layers: `refreshInFlight` collapses concurrent calls in
 * the same tab into one request, `withRefreshLock` queues the tabs.
 */
export function refreshSession(): Promise<AuthResponse | null> {
  refreshInFlight ??= withRefreshLock(rotateTokens).finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

/** Raw request. Throws ApiError on unsuccessful responses. */
export async function request(path: string, options: RequestOptions = {}): Promise<Response> {
  const useAuth = options.auth !== false;

  // If there is no access token or it has expired, refresh up front without waiting for a 401.
  if (useAuth && !hasFreshAccessToken() && getRefreshToken()) await refreshSession();

  const token = useAuth ? getAccessToken() : null;
  let res = await send(path, options, token);

  // 401: the token is invalid on the server (expiry, clock skew, revocation). Refresh ONCE and retry.
  if (res.status === 401 && useAuth && getRefreshToken()) {
    // If another request refreshed the token while this one was in flight, do not refresh a second time.
    const renewed = getAccessToken() !== token || (await refreshSession()) !== null;
    if (renewed) res = await send(path, options, getAccessToken());
  }

  if (!res.ok) throw await errorFromResponse(res);
  return res;
}

async function json<T>(path: string, options: RequestOptions): Promise<T> {
  const res = await request(path, options);
  // 204 and bodiless responses: the caller passes T as void.
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

type CallOptions = Omit<RequestOptions, "method" | "body">;

export const api = {
  get: <T>(path: string, options?: CallOptions) => json<T>(path, { ...options, method: "GET" }),
  post: <T>(path: string, body?: unknown, options?: CallOptions) =>
    json<T>(path, { ...options, method: "POST", body }),
  put: <T>(path: string, body?: unknown, options?: CallOptions) =>
    json<T>(path, { ...options, method: "PUT", body }),
  delete: <T = void>(path: string, options?: CallOptions) =>
    json<T>(path, { ...options, method: "DELETE" }),
};

/**
 * Generates a key for requests that must not be repeated, such as payments. Generate
 * the key ONCE per user intent (e.g. when the payment form opens) and send the
 * same key on retries; generating a new key on every attempt
 * defeats idempotency.
 */
export function newIdempotencyKey(): string {
  // randomUUID exists only in a secure context (https or localhost); otherwise fall back.
  const randomUUID = (crypto as Partial<Crypto>).randomUUID;
  if (randomUUID) return randomUUID.call(crypto);
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
