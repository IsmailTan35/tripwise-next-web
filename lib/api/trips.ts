/** Katalog uç noktaları: duraklar, firmalar, sefer arama, sefer ayrıntısı, koltuklar. */

import { api } from "./client";
import type { Dto, IsoDay, Paged, PageQuery } from "./types";

export type Station = Dto<"StationDto">;

/** `slug` arama süzgecinde ve asistan araçlarında kullanılır: "poyraz", "ege-yildizi", "bozkir". */
export type Company = Dto<"CompanyDto">;

/**
 * Koltuk düzeni. Şema düz `string` bildirir; seed yalnızca bu ikisini üretir.
 * Koltuk haritası düzeni koltukların `column` alanından çizer, bu değer
 * yalnızca etiket olarak kullanılır.
 */
export type BusLayout = "2+1" | "2+2";

/*
 * ENUM'LAR: OpenAPI belgesi TimeWindow, TripStatus ve TripSeatStatus için
 * `integer` bildirir, ama API JSON'da ve sorgu dizesinde ADLARI kullanır
 * ("evening", "Scheduled", "Available"). Bu yüzden üçü elle yazıldı; belge
 * düzelirse şemadaki karşılıklarıyla değiştirilebilir.
 */

/** Kalkış saatine göre zaman dilimi (Europe/Istanbul). */
export type TimeWindow = "morning" | "afternoon" | "evening" | "night";

export type TripStatus = "Scheduled" | "Departed" | "Completed" | "Cancelled";

export type SeatStatus = "Available" | "Held" | "Sold";

export const TIME_WINDOWS: ReadonlyArray<{ value: TimeWindow; label: string; hours: string }> = [
  { value: "morning", label: "Sabah", hours: "06–12" },
  { value: "afternoon", label: "Öğleden sonra", hours: "12–18" },
  { value: "evening", label: "Akşam", hours: "18–24" },
  { value: "night", label: "Gece", hours: "00–06" },
];

export type TripStop = Dto<"TripStopDto">;

/** Güzergâhtaki bir durak ve oraya varış zamanı (ilk durakta kalkış zamanı). */
export type TripRouteStop = Dto<"TripRouteStopDto">;

/** Arama sonucundaki sefer. `price` taban fiyattır (TRY); zamanlar UTC ISO. */
export type TripSummary = Omit<Dto<"TripSummaryDto">, "busLayout"> & { busLayout: BusLayout };

export type TripDetail = TripSummary & {
  status: TripStatus;
  stops: TripRouteStop[];
};

/**
 * Bir seferdeki koltuğun durumu (TripSeat + fiziksel Seat bilgisi).
 * `row` önden arkaya, `column` soldan sağa 1'den başlar; 2+1 düzeninde
 * 1. sütun tekli koltuktur. `price` koltuğa özgüdür (tekli koltuk daha pahalı olabilir).
 */
export type TripSeat = Omit<Dto<"TripSeatDto">, "status"> & { status: SeatStatus };

export type TripSearchQuery = PageQuery & {
  /** Şehir adı, ör. "İzmir"; API büyük/küçük harf ve aksan duyarsız eşleştirir. */
  origin: string;
  destination: string;
  date: IsoDay;
  timeWindow?: TimeWindow;
  /** Sınır değeri içerir (≤). */
  maxPrice?: number;
  /** Firma kısa adı (slug). */
  company?: string;
};

/** Sözlük listeleri sayfalı döner; tek istekte hepsini almak için API'nin üst sınırı. */
const ALL = 100;

export async function listStations(signal?: AbortSignal): Promise<Station[]> {
  const page = await api.get<Paged<Station>>("/api/stations", { query: { pageSize: ALL }, signal });
  return page.items;
}

/** Durak listesindeki şehirler, yinelenmeden ve Türkçe alfabe sırasıyla. */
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

/** Koltuklar düz dizi döner (sayfalama yok), numaraya göre sıralı. */
export function listTripSeats(id: string, signal?: AbortSignal): Promise<TripSeat[]> {
  return api.get<TripSeat[]>(`/api/trips/${encodeURIComponent(id)}/seats`, { signal });
}
