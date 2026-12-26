"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { IconButton } from "./Button";

const PLACEMENTS = {
  center: "m-auto w-[min(32rem,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)] rounded-xl",
  right: "my-0 mr-0 ml-auto h-dvh max-h-dvh w-[min(30rem,100vw)] border-y-0 border-r-0",
  left: "m-0 h-dvh max-h-dvh w-[min(20rem,85vw)] border-y-0 border-l-0",
} as const;

/**
 * Modal window built on the native <dialog>. The focus trap and Esc come from the
 * browser; clicking the backdrop closes it too. `placement="right"` is used as a side panel,
 * `"left"` as a drawer menu.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  footer,
  placement = "center",
  hideHeader = false,
  className,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  footer?: ReactNode;
  placement?: keyof typeof PLACEMENTS;
  /** Hides the title bar; the title is still read as the aria-label. */
  hideHeader?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    else if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={hideHeader ? undefined : titleId}
      aria-label={hideHeader ? title : undefined}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={() => {
        if (open) onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={cn(
        "flex-col border border-line bg-surface p-0 text-fg shadow-pop open:flex",
        PLACEMENTS[placement],
        className,
      )}
    >
      {open && (
        <>
          {!hideHeader && (
            <header className="flex items-start gap-3 border-b border-line px-4 py-3">
              <div className="min-w-0 flex-1">
                <h2 id={titleId} className="font-display text-lg font-semibold break-words">
                  {title}
                </h2>
                {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
              </div>
              <IconButton icon="close" label="Kapat" size="sm" onClick={onClose} />
            </header>
          )}
          <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
          {footer && (
            <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-4 py-3">
              {footer}
            </footer>
          )}
        </>
      )}
    </dialog>
  );
}
