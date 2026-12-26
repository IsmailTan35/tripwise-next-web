/**
 * Sahte veri katmanı: NEXT_PUBLIC_API_MOCK=1 iken client.ts istekleri gerçek
 * `fetch` yerine buraya yollar. Gerçek API gibi `Response` döndürür (başarıda
 * JSON, hatada ProblemDetails); bu yüzden kimlik başlığı, 401 yenilemesi ve
 * hata çevirisi sahte veriyle de aynı yoldan geçer.
 *
 * Kapsam (dalga 0): sağlık, giriş/kayıt/yenileme/çıkış/me, duraklar, firmalar,
 * sefer arama, sefer ayrıntısı, koltuk listesi. Diğer uç noktalar 404 döner;
 * yeni bir uç nokta eklemek için aşağıdaki ROUTES dizisine bir satır ekleyin.
 */

import type { AuthResponse, User } from "../auth";
import type { ProblemDetails } from "../errors";
import type { TimeWindow } from "../trips";
import { MOCK_COMPANIES, MOCK_PASSWORD, MOCK_STATIONS, MOCK_USERS } from "./data";
import { findTrip, timeWindowOf, toSummary, tripsFor } from "./trips";

const LATENCY_MS = 250;
const ACCESS_TTL_MS = 15 * 60_000;
const USERS_KEY = "tripwise-mock-users";

type MockContext = {
  url: URL;
  params: Record<string, string>;
  body: Record<string, unknown>;
  user: User | null;
};

type Handler = (ctx: MockContext) => Response;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function problem(status: number, title: string, extra: Partial<ProblemDetails> = {}): Response {
  return new Response(JSON.stringify({ type: "about:blank", title, status, ...extra }), {
    status,
    headers: { "Content-Type": "application/problem+json" },
  });
}

/* ---- Kullanıcılar ve belirteçler ---- */

type StoredUser = User & { password: string };

/** Kayıt olan kullanıcılar sekme kapanana kadar sessionStorage'da yaşar. */
function registeredUsers(): StoredUser[] {
  try {
    return JSON.parse(window.sessionStorage.getItem(USERS_KEY) ?? "[]") as StoredUser[];
  } catch {
    return [];
  }
}

function allUsers(): StoredUser[] {
  return [...MOCK_USERS.map((user) => ({ ...user, password: MOCK_PASSWORD })), ...registeredUsers()];
}

function publicUser(stored: StoredUser): User {
  const { id, email, fullName, roles, companyId } = stored;
  return { id, email, fullName, roles, companyId };
}

function issueTokens(user: User): AuthResponse {
  const expires = Date.now() + ACCESS_TTL_MS;
  return {
    accessToken: `mock.${user.id}.${expires}`,
    refreshToken: `mock-refresh.${user.id}`,
    expiresAt: new Date(expires).toISOString(),
    user,
  };
}

/** Authorization başlığındaki sahte belirteci çözer; süresi dolmuşsa null. */
function userFromHeader(header: string | null): User | null {
  const match = /^Bearer mock\.(.+)\.(\d+)$/.exec(header ?? "");
  if (!match || Number(match[2]) < Date.now()) return null;
  const user = allUsers().find((item) => item.id === match[1]);
  return user ? publicUser(user) : null;
}

/* ---- Uç noktalar ---- */

const login: Handler = ({ body }) => {
  const email = String(body.email ?? "").trim().toLowerCase();
  const user = allUsers().find((item) => item.email === email);
  if (!user || user.password !== body.password) {
    return problem(401, "Giriş başarısız", { detail: "E-posta ya da parola hatalı." });
  }
  return json(issueTokens(publicUser(user)));
};

const register: Handler = ({ body }) => {
  const email = String(body.email ?? "").trim().toLowerCase();
  if (allUsers().some((item) => item.email === email)) {
    return problem(400, "Doğrulama hatası", {
      errors: { Email: ["Bu e-posta adresiyle kayıtlı bir hesap var."] },
    });
  }
  const user: StoredUser = {
    id: `u-${Date.now().toString(36)}`,
    email,
    fullName: String(body.fullName ?? "").trim(),
    roles: ["Passenger"],
    companyId: null,
    password: String(body.password ?? ""),
  };
  try {
    window.sessionStorage.setItem(USERS_KEY, JSON.stringify([...registeredUsers(), user]));
  } catch {
    // depolama kapalı: kullanıcı yalnızca bu yanıt için geçerli olur
  }
  return json(issueTokens(publicUser(user)), 201);
};

const refresh: Handler = ({ body }) => {
  const match = /^mock-refresh\.(.+)$/.exec(String(body.refreshToken ?? ""));
  const user = match && allUsers().find((item) => item.id === match[1]);
  if (!user) return problem(401, "Yenileme belirteci geçersiz");
  return json(issueTokens(publicUser(user)));
};

const me: Handler = ({ user }) => (user ? json(user) : problem(401, "Oturum gerekli"));

const searchTrips: Handler = ({ url }) => {
  const q = url.searchParams;
  const origin = q.get("origin") ?? "";
  const destination = q.get("destination") ?? "";
  const date = q.get("date") ?? "";
  const errors: Record<string, string[]> = {};
  if (!origin) errors.Origin = ["Kalkış şehri zorunlu."];
  if (!destination) errors.Destination = ["Varış şehri zorunlu."];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) errors.Date = ["Tarih YYYY-AA-GG biçiminde olmalı."];
  if (Object.keys(errors).length) return problem(400, "Doğrulama hatası", { errors });

  const timeWindow = q.get("timeWindow") as TimeWindow | null;
  const maxPrice = Number(q.get("maxPrice")) || null;
  const company = q.get("company");
  const page = Math.max(1, Number(q.get("page")) || 1);
  const pageSize = Math.min(50, Math.max(1, Number(q.get("pageSize")) || 10));

  const matches = tripsFor(origin, destination, date).filter(
    ({ trip, localHour }) =>
      (!timeWindow || timeWindowOf(localHour) === timeWindow) &&
      (!maxPrice || trip.price <= maxPrice) &&
      (!company || trip.company.slug === company),
  );
  const items = matches
    .slice((page - 1) * pageSize, page * pageSize)
    .map(({ trip }) => toSummary(trip));
  return json({ items, page, pageSize, totalCount: matches.length });
};

const getTrip: Handler = ({ params }) => {
  const found = findTrip(params.id);
  return found ? json(found.trip) : problem(404, "Sefer bulunamadı");
};

const listSeats: Handler = ({ params }) => {
  const found = findTrip(params.id);
  return found ? json(found.seats) : problem(404, "Sefer bulunamadı");
};

const ROUTES: Array<[method: string, pattern: RegExp, handler: Handler]> = [
  ["GET", /^\/health\/live$/, () => json({ status: "Healthy" })],
  ["POST", /^\/api\/auth\/login$/, login],
  ["POST", /^\/api\/auth\/register$/, register],
  ["POST", /^\/api\/auth\/refresh$/, refresh],
  ["POST", /^\/api\/auth\/logout$/, () => new Response(null, { status: 204 })],
  ["GET", /^\/api\/auth\/me$/, me],
  ["GET", /^\/api\/stations$/, () => json(MOCK_STATIONS)],
  [
    "GET",
    /^\/api\/companies$/,
    () => json(MOCK_COMPANIES.map(({ id, slug, name }) => ({ id, slug, name }))),
  ],
  ["GET", /^\/api\/trips\/search$/, searchTrips],
  ["GET", /^\/api\/trips\/(?<id>[^/]+)$/, getTrip],
  ["GET", /^\/api\/trips\/(?<id>[^/]+)\/seats$/, listSeats],
];

function abortError(): DOMException {
  return new DOMException("İstek iptal edildi", "AbortError");
}

/** `fetch` ile aynı imza ve davranış: yanıtı döndürür, iptalde AbortError ile reddeder. */
export async function mockFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const signal = init.signal;
  if (signal?.aborted) throw abortError();
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, LATENCY_MS);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(abortError());
      },
      { once: true },
    );
  });

  const url = new URL(input);
  const method = (init.method ?? "GET").toUpperCase();
  const headers = new Headers(init.headers);

  let body: Record<string, unknown> = {};
  if (typeof init.body === "string" && init.body) {
    try {
      body = JSON.parse(init.body) as Record<string, unknown>;
    } catch {
      return problem(400, "Gövde geçerli JSON değil");
    }
  }

  for (const [routeMethod, pattern, handler] of ROUTES) {
    if (routeMethod !== method) continue;
    const match = pattern.exec(url.pathname);
    if (!match) continue;
    return handler({
      url,
      params: Object.fromEntries(
        Object.entries(match.groups ?? {}).map(([key, value]) => [key, decodeURIComponent(value)]),
      ),
      body,
      user: userFromHeader(headers.get("Authorization")),
    });
  }

  return problem(404, "Sahte katmanda bu uç nokta yok", {
    detail: `${method} ${url.pathname} henüz lib/api/mock içinde tanımlı değil.`,
  });
}
