/** Sistem uç noktaları: sağlık denetimi. */

import { request } from "./client";

/** API ayakta mı? Sonuç reachability deposuna da yansır (bkz. client.ts). */
export async function pingApi(signal?: AbortSignal): Promise<void> {
  await request("/health/live", { auth: false, signal });
}
