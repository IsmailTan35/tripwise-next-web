/**
 * Alanlar arası ortak tipler.
 *
 * NOT: Bu klasördeki tüm DTO tipleri ROADMAP bölüm 5'teki uç nokta ön
 * taslağına göre ELLE yazıldı. API ayağa kalkınca `npm run gen:api` ile
 * `generated/schema.d.ts` üretilir; alan dosyalarındaki elle yazılmış tipler
 * o şemadaki karşılıklarıyla değiştirilir (bkz. README, "API tipleri").
 */

/** Sayfalı liste: API'nin tüm liste uç noktalarının ortak zarfı. */
export type Paged<T> = {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
};

export type PageQuery = {
  page?: number;
  pageSize?: number;
};

export function pageCount(paged: Pick<Paged<unknown>, "pageSize" | "totalCount">): number {
  return Math.max(1, Math.ceil(paged.totalCount / paged.pageSize));
}

/**
 * Küçük sözlük listeleri (duraklar, firmalar) için: sözleşme ön taslağı
 * bunların düz dizi mi sayfalı zarf mı döneceğini söylemiyor; ikisini de kabul eder.
 */
export function unwrapList<T>(body: T[] | Paged<T>): T[] {
  return Array.isArray(body) ? body : body.items;
}

export type Role = "Passenger" | "CompanyAdmin" | "Admin";

export type Money = number;

/** ISO 8601 UTC zaman damgası, ör. "2026-12-27T18:30:00Z". */
export type IsoDateTime = string;

/** Takvim günü, "YYYY-AA-GG" (Europe/Istanbul). */
export type IsoDay = string;
