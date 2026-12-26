/**
 * API istemci katmanının dışa açılan yüzü. Sayfalar ve bileşenler buradan
 * içe aktarır: import { searchTrips, ApiError } from "@/lib/api".
 * Yeni alan eklerken: kendi dosyanızı açın ve buraya bir `export *` satırı ekleyin.
 */
export { api, API_MOCK, API_URL, newIdempotencyKey, refreshSession, request } from "./client";
export type { Query, RequestOptions } from "./client";
export * from "./errors";
export * from "./types";
export * from "./auth";
export * from "./trips";
export * from "./reservations";
export * from "./assistant";
export * from "./admin";
export * from "./reports";
export * from "./system";
