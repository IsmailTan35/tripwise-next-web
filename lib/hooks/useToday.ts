"use client";

import { useSyncExternalStore } from "react";
import { todayIsoDay } from "@/lib/format";

const subscribe = () => () => {};

/**
 * Today's date in Istanbul ("YYYY-MM-DD"). Returns an empty string on the server and
 * during hydration: the page is prerendered at build time, so its "today"
 * would be stale and would not match the client.
 */
export function useToday(): string {
  return useSyncExternalStore(subscribe, todayIsoDay, () => "");
}
