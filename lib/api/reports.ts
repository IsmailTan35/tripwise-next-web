/** Rapor uç noktaları. Doluluk raporu ekranı dalga 3'te yazılacak. */

import { api } from "./client";
import type { IsoDay } from "./types";

/** Ön taslak: güzergâh bazında doluluk (T-SQL view / stored procedure çıktısı). */
export type RouteOccupancyRow = {
  routeId: string;
  originCity: string;
  destinationCity: string;
  companyId: string;
  companyName: string;
  tripCount: number;
  totalSeats: number;
  soldSeats: number;
  /** 0–1 arası. */
  occupancyRate: number;
};

export type RouteOccupancyQuery = {
  from: IsoDay;
  to: IsoDay;
  /** Admin için isteğe bağlı; CompanyAdmin yalnızca kendi firmasını görür. */
  companyId?: string;
};

export function getRouteOccupancy(
  query: RouteOccupancyQuery,
  signal?: AbortSignal,
): Promise<RouteOccupancyRow[]> {
  return api.get<RouteOccupancyRow[]>("/api/reports/route-occupancy", { query, signal });
}
