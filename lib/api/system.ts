/** System endpoints: health check. */

import { request } from "./client";

/** Is the API up? The result is also reflected in the reachability store (see client.ts). */
export async function pingApi(signal?: AbortSignal): Promise<void> {
  await request("/health/live", { auth: false, signal });
}
