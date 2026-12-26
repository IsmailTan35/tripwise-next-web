/** Report endpoints. */

import { api } from "./client";
import type { Dto, IsoDay } from "./types";

/**
 * Occupancy per route (output of a T-SQL view + stored procedure). The schema
 * declares the fields as optional; in the response they are all filled in. `occupancyRate`
 * is a ratio between 0 and 1 (sold / total seats).
 */
export type RouteOccupancyRow = Required<Dto<"RouteOccupancyRow">>;

export type RouteOccupancyQuery = {
  from: IsoDay;
  to: IsoDay;
  /** Optional for Admin; CompanyAdmin sees only their own company. */
  companyId?: string;
};

/** The longest date range the API accepts (days); same as RouteOccupancyQueryValidator. */
export const OCCUPANCY_MAX_RANGE_DAYS = 366;

export function getRouteOccupancy(
  query: RouteOccupancyQuery,
  signal?: AbortSignal,
): Promise<RouteOccupancyRow[]> {
  return api.get<RouteOccupancyRow[]>("/api/reports/route-occupancy", { query, signal });
}
