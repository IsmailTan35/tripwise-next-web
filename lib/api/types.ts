/**
 * Types shared across domains.
 *
 * DTO types are derived from `generated/schema.d.ts` (the running API's OpenAPI
 * document, `npm run gen:api`); domain files pass the schema name with
 * `Dto<"...">`. Enums come as a union of names in the schema and are used
 * directly. The few places where the document deviates from the JSON on the wire
 * are fixed by hand here and in the domain files (see README, "API types").
 */

import type { components } from "./generated/schema";

type Schemas = components["schemas"];

type IsNumberOrString<T> = [number] extends [T] ? ([string] extends [T] ? true : false) : false;

/**
 * Narrows the generated type to the JSON on the wire. The .NET 10 OpenAPI generator
 * declares numbers as `number | string` (because "42" is also accepted when reading
 * JSON); in API responses, however, it always writes a number. This type reduces that
 * union to `number` and leaves the rest alone.
 */
export type Wire<T> =
  IsNumberOrString<T> extends true
    ? Exclude<T, string>
    : T extends ReadonlyArray<infer U>
      ? Wire<U>[]
      : T extends object
        ? { [K in keyof T]: Wire<T[K]> }
        : T;

/** The wire shape of a DTO from the schema: `Dto<"TripSummaryDto">`. */
export type Dto<Name extends keyof Schemas> = Wire<Schemas[Name]>;

/** Paged list: the common envelope of all the API's list endpoints (`PagedResultOf...`). */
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

/** ISO 8601 UTC timestamp, e.g. "2026-12-27T18:30:00Z". */
export type IsoDateTime = string;

/** Calendar day, "YYYY-MM-DD" (Europe/Istanbul). */
export type IsoDay = string;
