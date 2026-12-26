/** Rapor uç noktaları. */

import { api } from "./client";
import type { Dto, IsoDay } from "./types";

/**
 * Güzergâh bazında doluluk (T-SQL view + stored procedure çıktısı). Şema
 * alanları isteğe bağlı bildirir; yanıtta hepsi doludur. `occupancyRate`
 * 0-1 arası orandır (satılan / toplam koltuk).
 */
export type RouteOccupancyRow = Required<Dto<"RouteOccupancyRow">>;

export type RouteOccupancyQuery = {
  from: IsoDay;
  to: IsoDay;
  /** Admin için isteğe bağlı; CompanyAdmin yalnızca kendi firmasını görür. */
  companyId?: string;
};

/** API'nin kabul ettiği en uzun tarih aralığı (gün); RouteOccupancyQueryValidator ile aynı. */
export const OCCUPANCY_MAX_RANGE_DAYS = 366;

export function getRouteOccupancy(
  query: RouteOccupancyQuery,
  signal?: AbortSignal,
): Promise<RouteOccupancyRow[]> {
  return api.get<RouteOccupancyRow[]>("/api/reports/route-occupancy", { query, signal });
}
