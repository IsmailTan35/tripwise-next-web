"use client";

import { useSyncExternalStore } from "react";

/**
 * A shared clock that ticks once a second. A single timer feeds all subscribers;
 * it stops when the last subscriber leaves.
 */
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  timer ??= setInterval(() => listeners.forEach((notify) => notify()), 1000);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

const getSnapshot = () => Math.floor(Date.now() / 1000);
const getServerSnapshot = () => null;

/**
 * The current time (epoch seconds); re-renders once a second. Returns null on the server
 * and during hydration (the "now" baked into a prerendered page would be stale).
 */
export function useNowSeconds(): number | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/**
 * Time remaining until an instant (seconds, at least 0). Returns null if there is
 * no target or the clock is not ready yet.
 */
export function useSecondsUntil(iso: string | null | undefined): number | null {
  const now = useNowSeconds();
  if (!iso || now === null) return null;
  return Math.max(0, Math.ceil(Date.parse(iso) / 1000) - now);
}
