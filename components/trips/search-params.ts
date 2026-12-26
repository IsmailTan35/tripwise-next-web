import type { TimeWindow, TripSearchQuery } from "@/lib/api";
import { TIME_WINDOWS } from "@/lib/api";
import { isIsoDay } from "@/lib/format";

/**
 * Sefer aramasının URL ile eşlemesi. Arama ve süzgeç durumu yalnızca URL'de
 * yaşar: sayfa yenilenebilir, bağlantı paylaşılabilir, geri tuşu çalışır.
 */

/**
 * Seed'de en yoğun hat günde 5 sefer taşır; 4'lük sayfa, sayfalamanın gerçek
 * veriyle de görünmesini sağlar.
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

/** URL'den arama durumunu okur; zorunlu alanlar eksik ya da bozuksa null. */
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

/** Arama durumundan sonuç sayfası adresi üretir; boş süzgeçler yazılmaz. */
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
