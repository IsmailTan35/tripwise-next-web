"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Icon } from "@/components/ui";
import { API_MOCK, API_URL, pingApi } from "@/lib/api";
import { getReachability, subscribeReachability } from "@/lib/api/reachability";

const RETRY_MS = 5000;

/**
 * API'ye ulaşılamadığında tüm sayfaların üstünde görünen uyarı şeridi.
 * Açılışta bir kez sağlık uç noktasını yoklar; ulaşılamıyorsa API geri gelene
 * kadar birkaç saniyede bir yeniden dener ve şerit kendiliğinden kalkar.
 * Sahte veri kipinde bunun yerine küçük bir "sahte veri" bilgisi gösterir.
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
    // "unknown": hemen yokla; "offline": aralıklarla yeniden dene.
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
