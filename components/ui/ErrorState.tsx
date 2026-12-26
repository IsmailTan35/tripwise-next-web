"use client";

import { ApiError, API_URL } from "@/lib/api";
import { Button } from "./Button";
import { EmptyState } from "./EmptyState";

/**
 * Bir isteğin hatasını gösterir. Ağ hatasını (API'ye ulaşılamıyor) diğer
 * hatalardan ayırır; `onRetry` verilirse "Yeniden dene" düğmesi çıkar.
 */
export function ErrorState({
  error,
  onRetry,
  className,
}: {
  error: unknown;
  onRetry?: () => void;
  className?: string;
}) {
  const retry = onRetry && (
    <Button icon="refresh" onClick={onRetry}>
      Yeniden dene
    </Button>
  );

  if (error instanceof ApiError && error.kind === "network") {
    return (
      <EmptyState
        icon="cloudOff"
        tone="danger"
        title="API'ye ulaşılamıyor"
        description={
          <>
            <span className="font-mono">{API_URL}</span> adresindeki TripWise API yanıt vermiyor.
            API&apos;nin çalıştığından emin olup yeniden deneyin.
          </>
        }
        action={retry}
        className={className}
      />
    );
  }

  const message = error instanceof Error ? error.message : "Beklenmeyen bir hata oluştu";
  const status = error instanceof ApiError && error.status > 0 ? ` (HTTP ${error.status})` : "";
  return (
    <EmptyState
      icon="alert"
      tone="danger"
      title="Bir şeyler ters gitti"
      description={`${message}${status}`}
      action={retry}
      className={className}
    />
  );
}
