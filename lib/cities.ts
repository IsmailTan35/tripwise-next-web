/**
 * TripWise örnek veri evrenindeki şehirler (ROADMAP bölüm 5). Arama formu bu
 * sabit listeyi kullanır; API'den durak listesi çekmek gerekirse
 * `listStations()` (lib/api/trips.ts) hazırdır.
 */
export const CITIES = [
  "İstanbul",
  "Ankara",
  "İzmir",
  "Bursa",
  "Antalya",
  "Eskişehir",
  "Konya",
  "Adana",
] as const;

export type City = (typeof CITIES)[number];

export function isCity(value: string | null | undefined): value is City {
  return !!value && (CITIES as readonly string[]).includes(value);
}
