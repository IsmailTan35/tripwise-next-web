/**
 * Admin endpoints: /api/admin/{trips,buses,routes,reservations,companies}.
 * A company admin (CompanyAdmin) sees and changes only their own company's
 * records; the API enforces the scope from the company id in the token, the UI
 * cannot widen it by sending `companyId`.
 *
 * OPTIMISTIC CONCURRENCY: records carry a `rowVersion`. An update request sends
 * back the `rowVersion` value from when the record was read; if someone else
 * changed the record in the meantime the API returns 409 (`isStaleRecord`). The
 * screen asks the user to reload the record without discarding what they typed.
 */

import { api } from "./client";
import { ApiError } from "./errors";
import type { Reservation, ReservationStatus } from "./reservations";
import type { BusLayout, TripStatus } from "./trips";
import type { Dto, IsoDateTime, IsoDay, Paged, PageQuery } from "./types";

export type AdminCompany = Dto<"AdminCompanyDto">;

export type AdminTrip = Dto<"AdminTripDto">;

export type AdminBus = Omit<Dto<"BusDto">, "layout"> & { layout: BusLayout };

export type AdminRoute = Dto<"RouteDto">;

export type AdminTripListQuery = PageQuery & {
  /** Only meaningful for Admin; CompanyAdmin always sees their own company. */
  companyId?: string;
  routeId?: string;
  busId?: string;
  /** Departure day range (inclusive), in Turkey time. */
  from?: IsoDay;
  to?: IsoDay;
  status?: TripStatus;
};

export type CreateTripRequest = {
  routeId: string;
  busId: string;
  /** ISO timestamp with a time zone (UTC). Arrival is computed from the route's duration. */
  departureAt: IsoDateTime;
  basePrice: number;
  /** Surcharge added to the base price for single seats; has no effect in the 2+2 layout. */
  singleSeatSurcharge: number;
};

export type UpdateTripRequest = {
  departureAt: IsoDateTime;
  basePrice: number;
  /** The record's version from when it was read; if stale the API returns 409. */
  rowVersion: string;
};

export type AdminReservationListQuery = PageQuery & {
  companyId?: string;
  tripId?: string;
  status?: ReservationStatus;
};

/** The API's trip business rule errors (422) and conflicts (409). */
export const TRIP_ERROR = {
  busOverlap: "trip.bus_overlap",
  departureInPast: "trip.departure_in_past",
  inactiveRouteOrBus: "trip.inactive_route_or_bus",
  notEditable: "trip.not_editable",
  hasSoldSeats: "trip.has_sold_seats",
} as const;

/** Known business rule conflicts; these do not mean "the record is stale". */
const DOMAIN_CONFLICTS: ReadonlySet<string> = new Set([
  TRIP_ERROR.busOverlap,
  TRIP_ERROR.hasSoldSeats,
]);

/**
 * Is this 409 a "the record was changed by someone else"? The same status code is also returned
 * for business rule conflicts (e.g. the bus is on another trip at that time); those are told apart by their codes.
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

/** Cancels the trip (status becomes Cancelled); a trip with sold tickets cannot be deleted, it is cancelled. */
export function cancelAdminTrip(id: string): Promise<AdminTrip> {
  return api.post<AdminTrip>(`${path("trips", id)}/cancel`);
}

/** Only a trip with no sales and no reservations can be deleted; otherwise 409. */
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
