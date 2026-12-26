/**
 * TripWise örnek veri evrenindeki şehirler (ROADMAP bölüm 5). Yalnızca sahte
 * veri katmanı (lib/api/mock) kullanır; arayüz şehirleri `listCities()` ile
 * API'nin durak listesinden alır.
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
