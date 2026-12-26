import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Icon, type IconName } from "./Icon";

export type NoticeTone = "info" | "ok" | "warn" | "danger";

const TONES: Record<NoticeTone, string> = {
  info: "border-route/40 bg-route-soft text-fg",
  ok: "border-ok/40 bg-ok/12 text-fg",
  warn: "border-warn/50 bg-warn-soft text-fg",
  danger: "border-danger/50 bg-danger/12 text-fg",
};

const ICON_TONES: Record<NoticeTone, string> = {
  info: "text-route",
  ok: "text-ok",
  warn: "text-warn",
  danger: "text-danger",
};

const ICONS: Record<NoticeTone, IconName> = {
  info: "info",
  ok: "check",
  warn: "alert",
  danger: "alert",
};

/**
 * Persistent in-page notice box (unlike Toast it does not disappear). The error and
 * warning tones are announced with `role="alert"`, the others with `role="status"`.
 */
export function Notice({
  tone = "info",
  title,
  icon,
  action,
  className,
  children,
}: {
  tone?: NoticeTone;
  title?: ReactNode;
  icon?: IconName;
  /** Buttons at the bottom of the box. */
  action?: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div
      role={tone === "danger" || tone === "warn" ? "alert" : "status"}
      className={cn("flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm", TONES[tone], className)}
    >
      <Icon name={icon ?? ICONS[tone]} size={16} className={cn("mt-0.5 shrink-0", ICON_TONES[tone])} />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold break-words">{title}</p>}
        {children && <div className={cn("break-words text-muted", !!title && "mt-0.5")}>{children}</div>}
        {action && <div className="mt-2 flex flex-wrap gap-2">{action}</div>}
      </div>
    </div>
  );
}
