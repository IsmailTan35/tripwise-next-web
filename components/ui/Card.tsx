import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Plain surface card. */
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
 * Card styled like a ticket stub: body + a stub separated by a dashed line.
 * `orientation="split"` (default): stub on the right on wide screens, at the
 * bottom on narrow ones. `"stacked"`: stub always at the bottom. Styles: app/globals.css, .ticket-*.
 */
export function TicketCard({
  stub,
  orientation = "split",
  className,
  stubClassName,
  children,
}: {
  /** Stub content (price, action button ...). */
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
