import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Düz yüzey kartı. */
export function Card({
  padded = true,
  className,
  ...rest
}: { padded?: boolean } & HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-lg border border-line bg-surface shadow-card",
        padded && "p-4 md:p-5",
        className,
      )}
      {...rest}
    />
  );
}

/**
 * Bilet koçanı görünümlü kart: gövde + kesik çizgiyle ayrılan koçan.
 * `orientation="split"` (varsayılan): geniş ekranda koçan sağda, dar ekranda
 * altta. `"stacked"`: koçan her zaman altta. Stil: app/globals.css, .ticket-*.
 */
export function TicketCard({
  stub,
  orientation = "split",
  className,
  stubClassName,
  children,
}: {
  /** Koçan içeriği (fiyat, eylem düğmesi ...). */
  stub: ReactNode;
  orientation?: "split" | "stacked";
  className?: string;
  stubClassName?: string;
  children: ReactNode;
}) {
  return (
    <article className={cn("ticket", orientation === "split" && "ticket-split", className)}>
      <div className="ticket-body p-4 md:p-5">{children}</div>
      <div className={cn("ticket-stub p-4 md:p-5", stubClassName)}>{stub}</div>
    </article>
  );
}
