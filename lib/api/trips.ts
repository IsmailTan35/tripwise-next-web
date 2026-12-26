/** Katalog uç noktaları: duraklar, firmalar, sefer arama, sefer ayrıntısı, koltuklar. */

import { api } from "./client";
import {
  unwrapList,
  type IsoDateTime,
  type IsoDay,
  type Money,
  type Paged,
  type PageQuery,
} from "./types";

export type Station = {
  id: string;
  city: string;
  name: string;
};

export type Company = {
  id: string;
  /** Kısa ad; arama süzgecinde ve asistan araçlarında kullanılır: "poyraz", "ege-yildizi", "bozkir". */
  slug: string;
  name: string;
};

/** Koltuk düzeni: 2+1'de her sırada bir tekli koltuk bulunur. */
export type BusLayout = "2+1" | "2+2";

/** Kalkış saatine göre zaman dilimi (Europe/Istanbul). */
export type TimeWindow = "morning" | "afternoon" | "evening" | "night";

export const TIME_WINDOWS: ReadonlyArray<{ value: TimeWindow; label: string; hours: string }> = [
  { value: "morning", label: "Sabah", hours: "06–12" },
  { value: "afternoon", label: "Öğleden sonra", hours: "12–18" },
  { value: "evening", label: "Akşam", hours: "18–24" },
  { value: "night", label: "Gece", hours: "00–06" },
];

export type TripStop = {
  city: string;
  stationName: string;
};

export type TripSummary = {
  id: string;
  company: Company;
  origin: TripStop;
  destination: TripStop;
  departureAt: IsoDateTime;
  arrivalAt: IsoDateTime;
  durationMinutes: number;
  /** Taban fiyat (TRY). */
  price: Money;
  availableSeats: number;
  totalSeats: number;
  busLayout: BusLayout;
  amenities: string[];
};

export type TripDetail = TripSummary & {
  status: "Scheduled" | "Departed" | "Completed" | "Cancelled";
};

export type SeatStatus = "Available" | "Held" | "Sold";

/** Bir seferdeki koltuğun durumu (TripSeat + fiziksel Seat bilgisi). */
export type TripSeat = {
  seatId: string;
  /** Yolcunun gördüğü koltuk numarası. */
  number: number;
  /** Önden arkaya sıra, 1'den başlar. */
  row: number;
  isWindow: boolean;
  /** 2+1 düzenindeki tekli koltuk. */
  isSingle: boolean;
  status: SeatStatus;
  price: Money;
};

export type TripSearchQuery = PageQuery & {
  /** Şehir adı, ör. "İzmir". */
  origin: string;
  destination: string;
  date: IsoDay;
  timeWindow?: TimeWindow;
  maxPrice?: number;
  /** Firma kısa adı (slug). */
  company?: string;
};

export async function listStations(signal?: AbortSignal): Promise<Station[]> {
  return unwrapList(await api.get<Station[] | Paged<Station>>("/api/stations", { signal }));
}

export async function listCompanies(signal?: AbortSignal): Promise<Company[]> {
  return unwrapList(await api.get<Company[] | Paged<Company>>("/api/companies", { signal }));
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

export async function listTripSeats(id: string, signal?: AbortSignal): Promise<TripSeat[]> {
  return unwrapList(
    await api.get<TripSeat[] | Paged<TripSeat>>(`/api/trips/${encodeURIComponent(id)}/seats`, {
      signal,
    }),
  );
}
