import type { TimeWindow, TripSearchQuery } from "@/lib/api";
import { TIME_WINDOWS } from "@/lib/api";
import { isIsoDay } from "@/lib/format";

/**
 * Mapping between a trip search and the URL. The search and filter state lives only
 * in the URL: the page can be reloaded, the link can be shared, the back button works.
 */

/**
 * The busiest line in the seed has 5 trips a day; a page size of 4 makes the
 * pagination show up with real data too.
 */
export const PAGE_SIZE = 4;

export type TripSearchState = {
  origin: string;
  destination: string;
  date: string;
  timeWindow?: TimeWindow;
  maxPrice?: number;
  company?: string;
  page: number;
};

/** Reads the search state from the URL; null if required fields are missing or malformed. */
export function parseTripSearch(params: URLSearchParams): TripSearchState | null {
  const origin = params.get("origin")?.trim();
  const destination = params.get("destination")?.trim();
  const date = params.get("date");
  if (!origin || !destination || !isIsoDay(date)) return null;

  const timeWindow = TIME_WINDOWS.find((w) => w.value === params.get("timeWindow"))?.value;
  const maxPrice = Number(params.get("maxPrice"));
  const page = Number(params.get("page"));
  return {
    origin,
    destination,
    date,
    timeWindow,
    maxPrice: Number.isFinite(maxPrice) && maxPrice > 0 ? maxPrice : undefined,
    company: params.get("company") || undefined,
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

/** Builds the results page URL from the search state; empty filters are left out. */
export function tripsHref(state: Omit<TripSearchState, "page"> & { page?: number }): string {
  const params = new URLSearchParams({
    origin: state.origin,
    destination: state.destination,
    date: state.date,
  });
  if (state.timeWindow) params.set("timeWindow", state.timeWindow);
  if (state.maxPrice) params.set("maxPrice", String(state.maxPrice));
  if (state.company) params.set("company", state.company);
  if (state.page && state.page > 1) params.set("page", String(state.page));
  return `/trips?${params}`;
}

export function toSearchQuery(state: TripSearchState): TripSearchQuery {
  return { ...state, pageSize: PAGE_SIZE };
}
