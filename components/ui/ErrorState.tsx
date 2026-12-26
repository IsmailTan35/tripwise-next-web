"use client";

import { ApiError, API_URL } from "@/lib/api";
import { Button } from "./Button";
import { EmptyState } from "./EmptyState";

/**
 * Shows the error of a request. It tells a network error (API unreachable) apart
 * from other errors; if `onRetry` is given a "Yeniden dene" button appears.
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

  // Validation error (400 ProblemDetails): the server's per-field messages are listed.
  // "Yeniden dene" is not shown because repeating the same request would give the same result.
  if (error instanceof ApiError && error.kind === "validation") {
    const messages = Object.entries(error.fieldErrors);
    return (
      <EmptyState
        icon="alert"
        tone="danger"
        title="İstek geçersiz"
        description={
          <>
            <p>{error.message}</p>
            {messages.length > 0 && (
              <ul className="mt-2 flex flex-col gap-1">
                {messages.map(([field, text]) => (
                  <li key={field}>{text}</li>
                ))}
              </ul>
            )}
          </>
        }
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
