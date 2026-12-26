/**
 * The public face of the API client layer. Pages and components import
 * from here: import { searchTrips, ApiError } from "@/lib/api".
 * When adding a new domain: create your own file and add an `export *` line here.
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
