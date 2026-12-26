"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";
import { Icon } from "./Icon";

export type ToastTone = "info" | "ok" | "danger";

export type ToastInput = {
  title: string;
  description?: string;
  tone?: ToastTone;
  /** Milliseconds; if omitted it is chosen by tone. */
  duration?: number;
};

type ToastItem = ToastInput & { id: number };

const ToastContext = createContext<((toast: ToastInput) => void) | null>(null);

const TONE_CLASS: Record<ToastTone, string> = {
  info: "border-line",
  ok: "border-ok/50",
  danger: "border-danger/50",
};

const TONE_ICON = { info: "info", ok: "check", danger: "alert" } as const;
const TONE_ICON_CLASS: Record<ToastTone, string> = {
  info: "text-muted",
  ok: "text-ok",
  danger: "text-danger",
};

/** Transient notifications. Wrapped once in the shell; pages call `useToast()`. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const push = useCallback(
    (toast: ToastInput) => {
      const id = ++nextId.current;
      setItems((prev) => [...prev.slice(-3), { ...toast, id }]);
      const duration = toast.duration ?? (toast.tone === "danger" ? 8000 : 4500);
      timers.current.set(
        id,
        setTimeout(() => dismiss(id), duration),
      );
    },
    [dismiss],
  );

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((timer) => clearTimeout(timer));
  }, []);

  const value = useMemo(() => push, [push]);

  return (
    <ToastContext value={value}>
      {children}
      <div
        aria-live="polite"
        aria-label="Bildirimler"
        role="region"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-end gap-2 p-4"
      >
        {items.map((item) => {
          const tone = item.tone ?? "info";
          return (
            <div
              key={item.id}
              role={tone === "danger" ? "alert" : "status"}
              className={cn(
                "pointer-events-auto flex w-full max-w-sm items-start gap-2.5 rounded-lg animate-toast-in border bg-surface px-3 py-2.5 text-sm shadow-pop",
                TONE_CLASS[tone],
              )}
            >
              <Icon
                name={TONE_ICON[tone]}
                size={16}
                className={cn("mt-0.5 shrink-0", TONE_ICON_CLASS[tone])}
              />
              <div className="min-w-0 flex-1">
                <p className="font-medium break-words">{item.title}</p>
                {item.description && (
                  <p className="mt-0.5 break-words text-muted">{item.description}</p>
                )}
              </div>
              <button
                type="button"
                aria-label="Bildirimi kapat"
                onClick={() => dismiss(item.id)}
                className="shrink-0 rounded-sm text-muted hover:text-fg"
              >
                <Icon name="close" size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext>
  );
}

/** `const toast = useToast(); toast({ title: "Silindi", tone: "ok" })` */
export function useToast(): (toast: ToastInput) => void {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast, <ToastProvider> içinde kullanılmalı");
  return ctx;
}
