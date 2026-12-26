"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Icon } from "@/components/ui";
import { API_MOCK, API_URL, pingApi } from "@/lib/api";
import { getReachability, subscribeReachability } from "@/lib/api/reachability";

const RETRY_MS = 5000;

/**
 * Warning banner shown above every page when the API is unreachable.
 * It probes the health endpoint once on load; if unreachable it retries every
 * few seconds until the API is back and the banner goes away by itself.
 * In mock data mode it shows a small "mock data" note instead.
 */
export function ApiStatusBanner() {
  const reachability = useSyncExternalStore(
    subscribeReachability,
    getReachability,
    () => "unknown" as const,
  );

  useEffect(() => {
    if (reachability === "online") return;
    const controller = new AbortController();
    const ping = () => void pingApi(controller.signal).catch(() => {});
    // "unknown": probe right away; "offline": retry at intervals.
    if (reachability === "unknown") ping();
    const timer = setInterval(ping, RETRY_MS);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [reachability]);

  if (reachability === "offline") {
    return (
      <div
        role="alert"
        className="flex items-center justify-center gap-2 border-b border-danger/40 bg-danger/12 px-4 py-2 text-center text-sm text-danger"
      >
        <Icon name="cloudOff" size={16} className="shrink-0" />
        <span>
          API&apos;ye ulaşılamıyor (<span className="font-mono">{API_URL}</span>). Bağlantı yeniden
          deneniyor…
        </span>
      </div>
    );
  }

  if (API_MOCK) {
    return (
      <div className="border-b border-line bg-warn-soft px-4 py-1 text-center text-xs text-warn">
        Sahte veri kipi: istekler API&apos;ye gitmiyor (NEXT_PUBLIC_API_MOCK=1).
      </div>
    );
  }

  return null;
}
