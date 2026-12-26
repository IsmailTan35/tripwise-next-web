/**
 * Alanlar arası ortak tipler.
 *
 * DTO tipleri `generated/schema.d.ts` dosyasından (çalışan API'nin OpenAPI
 * belgesi, `npm run gen:api`) türetilir; alan dosyaları `Dto<"...">` ile
 * şemadaki adı verir. Belgenin tel üstündeki JSON'dan saptığı yerler burada
 * ve alan dosyalarında elle düzeltilir (bkz. README, "API tipleri").
 *
 * Rezervasyon, ödeme, asistan ve yönetim dosyalarındaki tipler hâlâ ön
 * taslaktır; o uç noktalar API'ye gelince aynı yolla şemaya bağlanır.
 */

import type { components } from "./generated/schema";

type Schemas = components["schemas"];

type IsNumberOrString<T> = [number] extends [T] ? ([string] extends [T] ? true : false) : false;

/**
 * Üretilen tipi tel üstündeki JSON'a göre daraltır. .NET 10'un OpenAPI üreticisi
 * sayıları `number | string` diye bildirir (JSON okurken "42" de kabul edildiği
 * için); API yanıtlarında ise her zaman sayı yazar. Bu tip o birleşimi
 * `number`'a indirir, gerisine dokunmaz.
 */
export type Wire<T> =
  IsNumberOrString<T> extends true
    ? Exclude<T, string>
    : T extends ReadonlyArray<infer U>
      ? Wire<U>[]
      : T extends object
        ? { [K in keyof T]: Wire<T[K]> }
        : T;

/** Şemadaki bir DTO'nun tel biçimi: `Dto<"TripSummaryDto">`. */
export type Dto<Name extends keyof Schemas> = Wire<Schemas[Name]>;

/** Sayfalı liste: API'nin tüm liste uç noktalarının ortak zarfı (`PagedResultOf...`). */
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

export type Role = "Passenger" | "CompanyAdmin" | "Admin";

export type Money = number;

/** ISO 8601 UTC zaman damgası, ör. "2026-12-27T18:30:00Z". */
export type IsoDateTime = string;

/** Takvim günü, "YYYY-AA-GG" (Europe/Istanbul). */
export type IsoDay = string;
