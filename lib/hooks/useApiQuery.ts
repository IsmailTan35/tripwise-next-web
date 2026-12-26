"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isAbortError } from "@/lib/api";

export type ApiQuery<T> = {
  data: T | undefined;
  error: unknown;
  /** Request in flight: first load, key change or `reload`. */
  loading: boolean;
  /** Requests again with the same key (for the "Yeniden dene" button). */
  reload: () => void;
};

type State<T> = { key: string | null; epoch: number; data?: T; error?: unknown };

/**
 * Binds a GET request to a component: re-requests when the key changes, aborts
 * the previous request, returns the loading/error/data states.
 *
 *   const trips = useApiQuery(`trips:${qs}`, (signal) => searchTrips(query, signal));
 *
 * When `key` is null no request is made (e.g. while a required parameter is missing).
 * There is no cache; it was left out on purpose at this scale (no SWR/React Query dependency).
 */
export function useApiQuery<T>(
  key: string | null,
  fetcher: (signal: AbortSignal) => Promise<T>,
): ApiQuery<T> {
  const [state, setState] = useState<State<T>>({ key: null, epoch: 0 });
  const [epoch, setEpoch] = useState(0);

  // The fetcher may be a new function on every render; only the key should trigger the effect.
  const fetcherRef = useRef(fetcher);
  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  useEffect(() => {
    if (key === null) return;
    const controller = new AbortController();
    fetcherRef.current(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setState({ key, epoch, data });
      },
      (error: unknown) => {
        if (!controller.signal.aborted && !isAbortError(error)) setState({ key, epoch, error });
      },
    );
    return () => controller.abort();
  }, [key, epoch]);

  const reload = useCallback(() => setEpoch((n) => n + 1), []);

  // The state is valid if it belongs to the current key and attempt; otherwise it counts as loading.
  // During `reload` (same key, new attempt) the old data stays visible so the
  // screen does not flicker back to the skeleton; on a key change the old data is not shown.
  const sameKey = key !== null && state.key === key;
  const current = sameKey && state.epoch === epoch;
  return {
    data: sameKey ? state.data : undefined,
    error: current ? state.error : undefined,
    loading: key !== null && !current,
    reload,
  };
}
