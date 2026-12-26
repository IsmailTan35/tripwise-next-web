"use client";

import { ErrorState } from "@/components/ui";

/**
 * If an uncaught error occurs while a page renders, the shell stays up and this
 * is shown instead of the content. In Next.js 16 the retry function is `retry` (the old
 * `reset` only clears the error state, it does not re-request the content);
 * `error` may not be an Error, ErrorState narrows it itself.
 */
export default function RouteError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10">
      <ErrorState error={error} onRetry={retry} />
    </div>
  );
}
