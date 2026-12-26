/**
 * Sahte veri: ROADMAP bölüm 5'teki örnek veri evreni (üç kurgusal firma,
 * sekiz şehir) ve sahte katmana özgü deneme hesapları.
 */

import { CITIES } from "@/lib/cities";
import type { User } from "../auth";
import type { BusLayout, Company, Station } from "../trips";

export const MOCK_COMPANIES: Array<Company & { layouts: BusLayout[]; amenities: string[] }> = [
  {
    id: "c-poyraz",
    slug: "poyraz",
    name: "Poyraz Turizm",
    layouts: ["2+1"],
    amenities: ["Wi-Fi", "İkram", "Koltuk ekranı", "USB priz"],
  },
  {
    id: "c-ege-yildizi",
    slug: "ege-yildizi",
    name: "Ege Yıldızı",
    layouts: ["2+2", "2+1"],
    amenities: ["Wi-Fi", "İkram", "USB priz"],
  },
  {
    id: "c-bozkir",
    slug: "bozkir",
    name: "Bozkır Ekspres",
    layouts: ["2+2"],
    amenities: ["İkram", "USB priz"],
  },
];

export const MOCK_STATIONS: Station[] = CITIES.map((city, i) => ({
  id: `s-${i}`,
  city,
  name: `${city} Otogarı`,
}));

/** Şehir çiftleri arası yaklaşık yolculuk süresi (dakika); çift simetriktir. */
const DURATIONS: Record<string, number> = {
  "İstanbul|Ankara": 360,
  "İstanbul|İzmir": 420,
  "İstanbul|Bursa": 180,
  "İstanbul|Antalya": 660,
  "İstanbul|Eskişehir": 300,
  "İstanbul|Konya": 600,
  "İstanbul|Adana": 840,
  "Ankara|İzmir": 480,
  "Ankara|Bursa": 330,
  "Ankara|Antalya": 450,
  "Ankara|Eskişehir": 180,
  "Ankara|Konya": 210,
  "Ankara|Adana": 420,
  "İzmir|Bursa": 300,
  "İzmir|Antalya": 420,
  "İzmir|Eskişehir": 390,
  "İzmir|Konya": 480,
  "İzmir|Adana": 780,
  "Bursa|Antalya": 480,
  "Bursa|Eskişehir": 120,
  "Bursa|Konya": 420,
  "Bursa|Adana": 720,
  "Antalya|Eskişehir": 390,
  "Antalya|Konya": 270,
  "Antalya|Adana": 540,
  "Eskişehir|Konya": 300,
  "Eskişehir|Adana": 540,
  "Konya|Adana": 300,
};

export function durationBetween(origin: string, destination: string): number | null {
  return DURATIONS[`${origin}|${destination}`] ?? DURATIONS[`${destination}|${origin}`] ?? null;
}

/**
 * Deneme hesapları. Yalnızca sahte katmanda geçerlidir; gerçek API'nin seed
 * kullanıcılarıyla ilgisi yoktur. Giriş sayfası sahte kipte bunları gösterir.
 */
export const MOCK_PASSWORD = "Tripwise1";

export const MOCK_USERS: User[] = [
  {
    id: "u-passenger",
    email: "yolcu@tripwise.test",
    fullName: "Deniz Yolcu",
    roles: ["Passenger"],
    companyId: null,
  },
  {
    id: "u-company",
    email: "firma@tripwise.test",
    fullName: "Poyraz Yetkilisi",
    roles: ["CompanyAdmin"],
    companyId: "c-poyraz",
  },
  {
    id: "u-admin",
    email: "admin@tripwise.test",
    fullName: "Sistem Yöneticisi",
    roles: ["Admin"],
    companyId: null,
  },
];
