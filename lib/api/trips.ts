/** Catalog endpoints: stations, companies, trip search, trip detail, seats. */

import { api } from "./client";
import type { Dto, IsoDay, Paged, PageQuery } from "./types";

export type Station = Dto<"StationDto">;

/** `slug` is used in the search filter and in the assistant tools: "poyraz", "ege-yildizi", "bozkir". */
export type Company = Dto<"CompanyDto">;

/**
 * Seat layout. The schema declares a plain `string`; the seed only produces these two.
 * The seat map draws the layout from the seats' `column` field, this value
 * is used only as a label.
 */
export type BusLayout = "2+1" | "2+2";

/**
 * Time window by departure time (Europe/Istanbul). The schema declares the values
 * capitalized ("Evening"); the API ignores case in the query string and the
 * UI's URLs (`?timeWindow=evening`) use lowercase, which is why
 * this type is hand-written.
 */
export type TimeWindow = "morning" | "afternoon" | "evening" | "night";

export type TripStatus = Dto<"TripStatus">;

export type SeatStatus = Dto<"TripSeatStatus">;

export const TIME_WINDOWS: ReadonlyArray<{ value: TimeWindow; label: string; hours: string }> = [
  { value: "morning", label: "Sabah", hours: "06–12" },
  { value: "afternoon", label: "Öğleden sonra", hours: "12–18" },
  { value: "evening", label: "Akşam", hours: "18–24" },
  { value: "night", label: "Gece", hours: "00–06" },
];

export type TripStop = Dto<"TripStopDto">;

/** A stop on the route and the arrival time there (departure time for the first stop). */
export type TripRouteStop = Dto<"TripRouteStopDto">;

/** A trip in the search results. `price` is the base price (TRY); times are UTC ISO. */
export type TripSummary = Omit<Dto<"TripSummaryDto">, "busLayout"> & { busLayout: BusLayout };

export type TripDetail = Omit<Dto<"TripDetailDto">, "busLayout"> & { busLayout: BusLayout };

/**
 * The state of a seat on a trip (TripSeat + the physical Seat info).
 * `row` counts front to back and `column` left to right, both from 1; in the 2+1 layout
 * column 1 is the single seat. `price` is per seat (a single seat may cost more).
 */
export type TripSeat = Dto<"TripSeatDto">;

export type TripSearchQuery = PageQuery & {
  /** City name, e.g. "İzmir"; the API matches case- and accent-insensitively. */
  origin: string;
  destination: string;
  date: IsoDay;
  timeWindow?: TimeWindow;
  /** Inclusive of the limit value (≤). */
  maxPrice?: number;
  /** Company short name (slug). */
  company?: string;
};

/** Lookup lists come back paged; the API's upper limit, to fetch them all in one request. */
const ALL = 100;

export async function listStations(signal?: AbortSignal): Promise<Station[]> {
  const page = await api.get<Paged<Station>>("/api/stations", { query: { pageSize: ALL }, signal });
  return page.items;
}

/** The cities in the station list, deduplicated and in Turkish alphabetical order. */
export async function listCities(signal?: AbortSignal): Promise<string[]> {
  const stations = await listStations(signal);
  return [...new Set(stations.map((station) => station.city))].sort((a, b) =>
    a.localeCompare(b, "tr"),
  );
}

export async function listCompanies(signal?: AbortSignal): Promise<Company[]> {
  const page = await api.get<Paged<Company>>("/api/companies", { query: { pageSize: ALL }, signal });
  return page.items;
}

export function searchTrips(
  query: TripSearchQuery,
  signal?: AbortSignal,
): Promise<Paged<TripSummary>> {
  return api.get<Paged<TripSummary>>("/api/trips/search", { query, signal });
}

export function getTrip(id: string, signal?: AbortSignal): Promise<TripDetail> {
  return api.get<TripDetail>(`/api/trips/${encodeURIComponent(id)}`, { signal });
}

/** Seats come back as a flat array (no paging), sorted by number. */
export function listTripSeats(id: string, signal?: AbortSignal): Promise<TripSeat[]> {
  return api.get<TripSeat[]>(`/api/trips/${encodeURIComponent(id)}/seats`, { signal });
}
