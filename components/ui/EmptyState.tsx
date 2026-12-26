import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Icon, type IconName } from "./Icon";

/** Empty state: when there is no data to show or the page is not ready yet. */
export function EmptyState({
  icon = "info",
  title,
  description,
  action,
  tone = "neutral",
  className,
}: {
  icon?: IconName;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  tone?: "neutral" | "danger";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-3 rounded-lg border border-dashed border-line px-6 py-12 text-center",
        className,
      )}
    >
      <span
        className={cn(
          "flex size-12 items-center justify-center rounded-full",
          tone === "danger" ? "bg-danger/12 text-danger" : "bg-route-soft text-route",
        )}
      >
        <Icon name={icon} size={22} />
      </span>
      <h2 className="font-display text-lg font-semibold">{title}</h2>
      {description && <div className="max-w-md text-sm text-muted">{description}</div>}
      {action && <div className="mt-1 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}
