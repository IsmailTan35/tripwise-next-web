/**
 * Cities of the TripWise sample data universe. Used only by
 * the mock data layer (lib/api/mock); the UI gets cities from the API's
 * station list via `listCities()`.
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
