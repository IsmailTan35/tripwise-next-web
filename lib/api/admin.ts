/**
 * Yönetim uç noktaları: /api/admin/{companies,buses,routes,trips}. Ekranlar
 * dalga 3'te `web-assistant-admin` oturumunda yazılacak; bu dosya o oturuma
 * aittir. Şimdilik yalnızca ortak CRUD kalıbı ve yolların sabitleri var;
 * DTO'lar OpenAPI şeması gelince `npm run gen:api` çıktısından alınmalı.
 */

import { api } from "./client";
import type { Paged, PageQuery } from "./types";

export type AdminResource = "companies" | "buses" | "routes" | "trips";

/**
 * Bir yönetim kaynağı için tipli CRUD işlevleri üretir:
 *   const buses = adminResource<Bus, BusInput>("buses");
 *   await buses.list({ page: 1 });
 */
export function adminResource<T, TInput = Partial<T>>(resource: AdminResource) {
  const base = `/api/admin/${resource}`;
  return {
    list: (query: PageQuery & Record<string, string | number | undefined> = {}, signal?: AbortSignal) =>
      api.get<Paged<T>>(base, { query, signal }),
    get: (id: string, signal?: AbortSignal) =>
      api.get<T>(`${base}/${encodeURIComponent(id)}`, { signal }),
    create: (body: TInput) => api.post<T>(base, body),
    update: (id: string, body: TInput) => api.put<T>(`${base}/${encodeURIComponent(id)}`, body),
    remove: (id: string) => api.delete(`${base}/${encodeURIComponent(id)}`),
  };
}
