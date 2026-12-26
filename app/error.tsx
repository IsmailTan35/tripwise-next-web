"use client";

import { ErrorState } from "@/components/ui";

/**
 * Sayfa çizilirken yakalanmamış bir hata olursa kabuk ayakta kalır, içerik
 * yerine bu görünür. Next.js 16'da yeniden deneme işlevi `retry`dir (eski
 * `reset` yalnızca hata durumunu temizler, içeriği yeniden istemez);
 * `error` Error olmayabilir, ErrorState bunu kendisi daraltır.
 */
export default function RouteError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10">
      <ErrorState error={error} onRetry={retry} />
    </div>
  );
}
