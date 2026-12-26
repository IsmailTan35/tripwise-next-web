"use client";

import { useSyncExternalStore } from "react";
import { todayIsoDay } from "@/lib/format";

const subscribe = () => () => {};

/**
 * İstanbul'da bugünün tarihi ("YYYY-AA-GG"). Sunucuda ve hydration sırasında
 * boş dize döner: sayfa derleme anında önceden üretildiği için oradaki "bugün"
 * eski kalırdı ve istemciyle uyuşmazdı.
 */
export function useToday(): string {
  return useSyncExternalStore(subscribe, todayIsoDay, () => "");
}
