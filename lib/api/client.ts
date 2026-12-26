/**
 * TripWise API ile konuşan ortak katman. Alan dosyaları (auth.ts, trips.ts,
 * reservations.ts ...) yalnızca buradaki `api.get/post/put/delete`
 * yardımcılarını kullanır; doğrudan `fetch` çağırmaz.
 *
 * Bu katmanın üstlendikleri:
 *  - temel adres (NEXT_PUBLIC_API_URL) ve sorgu dizesi kurma,
 *  - `Authorization: Bearer <jwt>` başlığı,
 *  - süresi dolan erişim belirtecini yenileme; 401'de BİR kez yenileyip isteği yeniden deneme
 *    (eşzamanlı isteklerde ve sekmeler arasında tek yenileme çağrısı),
 *  - ProblemDetails gövdelerini ve ağ hatalarını tek tipe (ApiError) çevirme,
 *  - `Idempotency-Key` başlığı,
 *  - NEXT_PUBLIC_API_MOCK=1 iken isteği sahte katmana yönlendirme (sayfalar farkı bilmez).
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
  /** Boş, null ve undefined değerler sorgu dizesine yazılmaz. */
  query?: Query;
  /** JSON olarak gönderilecek gövde. */
  body?: unknown;
  signal?: AbortSignal;
  /** false: Authorization başlığı eklenmez ve 401'de yenileme denenmez (giriş, kayıt, yenileme). */
  auth?: boolean;
  /** `Idempotency-Key` başlığı; bkz. newIdempotencyKey(). */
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
 * Taşıma: gerçek `fetch` ya da sahte katman. İkisi de `Response` döndürür;
 * böylece kimlik başlığı, 401 yenilemesi ve hata çevirisi sahte veriyle de
 * aynı koddan geçer. Dinamik import sahte katmanı ayrı bir parçaya ayırır;
 * kip kapalıyken tarayıcı o parçayı hiç indirmez.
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
    // fetch yalnızca ağ düzeyinde başarısız olunca reddeder (API kapalı, DNS, CORS).
    setReachability("offline");
    throw new ApiError(0, null);
  }
}

/** Aynı sekmede eşzamanlı yenileme istekleri tek bir çağrıyı paylaşır. */
let refreshInFlight: Promise<AuthResponse | null> | null = null;

const REFRESH_LOCK = "tripwise-auth-refresh";

/**
 * Sekmeler arası kilit. Yenileme belirteci tek kullanımlıktır ve localStorage
 * üzerinden tüm sekmelerce paylaşılır; iki sekme aynı belirteci aynı anda
 * kullanırsa API ikincisini çalınmış belirteç sayıp kullanıcının TÜM
 * oturumlarını kapatır. Web Locks kilidi yenilemeleri sıraya dizer; sırası
 * gelen sekme depodaki GÜNCEL belirteci okur. Kilit desteği yoksa (eski
 * tarayıcı, güvensiz köken) yalnızca sekme içi tekilleştirme kalır.
 */
function withRefreshLock<T>(task: () => Promise<T>): Promise<T> {
  const locks = typeof navigator === "undefined" ? undefined : navigator.locks;
  // lib.dom tipi geri dönüşü Promise<Promise<T>> çıkarır; çalışma anında düzleşir.
  return locks ? (locks.request(REFRESH_LOCK, task) as Promise<T>) : task();
}

async function rotateTokens(): Promise<AuthResponse | null> {
  // Kilidi aldıktan SONRA okunur: beklerken başka bir sekme belirteci değiştirmiş olabilir.
  const refreshToken = getRefreshToken();
  if (!refreshToken) return null;
  let res: Response;
  try {
    res = await send("/api/auth/refresh", { method: "POST", body: { refreshToken } }, null);
  } catch {
    return null;
  }
  if (res.status === 400 || res.status === 401) {
    // Belirteç geçersiz, süresi dolmuş ya da iptal edilmiş: oturum bitti.
    clearTokens();
    notifySessionLost();
    return null;
  }
  // 429 ve 5xx geçicidir: belirteç korunur, bu istek başarısız sayılır.
  if (!res.ok) return null;
  const tokens = (await res.json()) as AuthResponse;
  setTokens(tokens);
  return tokens;
}

/**
 * Yenileme belirteciyle yeni belirteç çifti alır; başarısızsa null döner.
 * Belirteç reddedilirse oturum düşürülür; ağ hatasında ve geçici sunucu
 * hatasında belirteç korunur ki API geri gelince oturum sürsün.
 *
 * Tekillik iki katmandadır: `refreshInFlight` aynı sekmedeki eşzamanlı
 * çağrıları tek isteğe indirir, `withRefreshLock` sekmeleri sıraya dizer.
 */
export function refreshSession(): Promise<AuthResponse | null> {
  refreshInFlight ??= withRefreshLock(rotateTokens).finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

/** Ham istek. Başarısız yanıtlarda ApiError fırlatır. */
export async function request(path: string, options: RequestOptions = {}): Promise<Response> {
  const useAuth = options.auth !== false;

  // Erişim belirteci yoksa ya da süresi dolduysa 401'i beklemeden önce yenile.
  if (useAuth && !hasFreshAccessToken() && getRefreshToken()) await refreshSession();

  const token = useAuth ? getAccessToken() : null;
  let res = await send(path, options, token);

  // 401: belirteç sunucuda geçersiz (süre, saat farkı, iptal). BİR kez yenile ve yeniden dene.
  if (res.status === 401 && useAuth && getRefreshToken()) {
    // Bu istek yoldayken başka bir istek belirteci yenilediyse ikinci kez yenileme.
    const renewed = getAccessToken() !== token || (await refreshSession()) !== null;
    if (renewed) res = await send(path, options, getAccessToken());
  }

  if (!res.ok) throw await errorFromResponse(res);
  return res;
}

async function json<T>(path: string, options: RequestOptions): Promise<T> {
  const res = await request(path, options);
  // 204 ve gövdesiz yanıtlar: çağıran taraf T'yi void olarak verir.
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
 * Ödeme gibi yinelenmemesi gereken istekler için anahtar üretir. Anahtarı
 * kullanıcının niyeti başına BİR kez üretin (ör. ödeme formu açıldığında) ve
 * yeniden denemelerde aynı anahtarı gönderin; her denemede yeni anahtar
 * üretmek idempotency'yi boşa çıkarır.
 */
export function newIdempotencyKey(): string {
  // randomUUID yalnızca güvenli bağlamda (https ya da localhost) vardır; yoksa yedeğe düşülür.
  const randomUUID = (crypto as Partial<Crypto>).randomUUID;
  if (randomUUID) return randomUUID.call(crypto);
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
