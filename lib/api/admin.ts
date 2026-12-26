/**
 * Yönetim uç noktaları: /api/admin/{trips,buses,routes,reservations,companies}.
 * Firma yöneticisi (CompanyAdmin) yalnızca kendi firmasının kayıtlarını görür
 * ve değiştirir; kapsamı API belirteçteki firma kimliğinden uygular, arayüz
 * `companyId` göndererek kapsamı genişletemez.
 *
 * İYİMSER EŞZAMANLILIK: kayıtlar `rowVersion` taşır. Güncelleme isteği
 * okunduğu andaki `rowVersion` değerini geri gönderir; kayıt bu arada başka
 * biri tarafından değiştirildiyse API 409 döner (`isStaleRecord`). Ekran
 * kullanıcının yazdıklarını silmeden kaydı yeniden yüklemesini ister.
 */

import { api } from "./client";
import { ApiError } from "./errors";
import type { Reservation, ReservationStatus } from "./reservations";
import type { BusLayout, TripStatus } from "./trips";
import type { Dto, IsoDateTime, IsoDay, Paged, PageQuery } from "./types";

export type AdminCompany = Dto<"AdminCompanyDto">;

export type AdminTrip = Omit<Dto<"AdminTripDto">, "status"> & { status: TripStatus };

export type AdminBus = Omit<Dto<"BusDto">, "layout"> & { layout: BusLayout };

export type AdminRoute = Dto<"RouteDto">;

export type AdminTripListQuery = PageQuery & {
  /** Yalnızca Admin için anlamlıdır; CompanyAdmin her zaman kendi firmasını görür. */
  companyId?: string;
  routeId?: string;
  busId?: string;
  /** Kalkış günü aralığı (dahil), Türkiye saatiyle. */
  from?: IsoDay;
  to?: IsoDay;
  status?: TripStatus;
};

export type CreateTripRequest = {
  routeId: string;
  busId: string;
  /** Saat dilimi içeren ISO zaman damgası (UTC). Varış, güzergâhın süresinden hesaplanır. */
  departureAt: IsoDateTime;
  basePrice: number;
  /** Tekli koltukların taban fiyata eklenen farkı; 2+2 düzeninde etkisizdir. */
  singleSeatSurcharge: number;
};

export type UpdateTripRequest = {
  departureAt: IsoDateTime;
  basePrice: number;
  /** Kaydın okunduğu andaki sürümü; eskiyse API 409 döner. */
  rowVersion: string;
};

export type AdminReservationListQuery = PageQuery & {
  companyId?: string;
  tripId?: string;
  status?: ReservationStatus;
};

/** API'nin sefer iş kuralı hataları (422) ve çakışmaları (409). */
export const TRIP_ERROR = {
  busOverlap: "trip.bus_overlap",
  departureInPast: "trip.departure_in_past",
  inactiveRouteOrBus: "trip.inactive_route_or_bus",
  notEditable: "trip.not_editable",
  hasSoldSeats: "trip.has_sold_seats",
} as const;

/** Bilinen iş kuralı çakışmaları; bunlar "kayıt eskidi" anlamına gelmez. */
const DOMAIN_CONFLICTS: ReadonlySet<string> = new Set([
  TRIP_ERROR.busOverlap,
  TRIP_ERROR.hasSoldSeats,
]);

/**
 * 409 "kayıt başka biri tarafından değiştirildi" mi? Aynı durum kodu iş kuralı
 * çakışmalarında da döner (ör. otobüs o saatte başka seferde); onlar kodlarıyla ayrılır.
 */
export function isStaleRecord(err: unknown): boolean {
  return (
    err instanceof ApiError &&
    err.status === 409 &&
    !(err.code !== undefined && DOMAIN_CONFLICTS.has(err.code))
  );
}

const path = (resource: string, id?: string) =>
  id ? `/api/admin/${resource}/${encodeURIComponent(id)}` : `/api/admin/${resource}`;

export function listAdminTrips(
  query: AdminTripListQuery = {},
  signal?: AbortSignal,
): Promise<Paged<AdminTrip>> {
  return api.get<Paged<AdminTrip>>(path("trips"), { query, signal });
}

export function getAdminTrip(id: string, signal?: AbortSignal): Promise<AdminTrip> {
  return api.get<AdminTrip>(path("trips", id), { signal });
}

export function createAdminTrip(body: CreateTripRequest): Promise<AdminTrip> {
  return api.post<AdminTrip>(path("trips"), body);
}

export function updateAdminTrip(id: string, body: UpdateTripRequest): Promise<AdminTrip> {
  return api.put<AdminTrip>(path("trips", id), body);
}

/** Seferi iptal eder (durum Cancelled olur); satılmış bileti olan sefer silinemez, iptal edilir. */
export function cancelAdminTrip(id: string): Promise<AdminTrip> {
  return api.post<AdminTrip>(`${path("trips", id)}/cancel`);
}

/** Yalnızca satışı ve rezervasyonu olmayan sefer silinebilir; aksi hâlde 409. */
export function deleteAdminTrip(id: string): Promise<void> {
  return api.delete(path("trips", id));
}

export function listAdminBuses(
  query: PageQuery & { companyId?: string; search?: string } = {},
  signal?: AbortSignal,
): Promise<Paged<AdminBus>> {
  return api.get<Paged<AdminBus>>(path("buses"), { query, signal });
}

export function listAdminRoutes(
  query: PageQuery & { companyId?: string; search?: string } = {},
  signal?: AbortSignal,
): Promise<Paged<AdminRoute>> {
  return api.get<Paged<AdminRoute>>(path("routes"), { query, signal });
}

export function listAdminCompanies(
  query: PageQuery & { search?: string } = {},
  signal?: AbortSignal,
): Promise<Paged<AdminCompany>> {
  return api.get<Paged<AdminCompany>>(path("companies"), { query, signal });
}

export function listAdminReservations(
  query: AdminReservationListQuery = {},
  signal?: AbortSignal,
): Promise<Paged<Reservation>> {
  return api.get<Paged<Reservation>>(path("reservations"), { query, signal });
}
