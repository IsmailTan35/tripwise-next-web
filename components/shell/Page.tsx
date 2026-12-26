import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

const WIDTHS = {
  narrow: "max-w-md",
  medium: "max-w-3xl",
  wide: "max-w-6xl",
} as const;

/**
 * Standart sayfa düzeni: başlık, açıklama, sağda eylemler ve içerik. Kendi
 * düzenini kuran sayfalar (ör. sohbet) bunu kullanmak zorunda değil.
 */
export function Page({
  title,
  description,
  eyebrow,
  actions,
  width = "wide",
  children,
}: {
  title: string;
  description?: ReactNode;
  /** Başlığın üstündeki küçük etiket (ör. bölüm adı). */
  eyebrow?: ReactNode;
  actions?: ReactNode;
  width?: keyof typeof WIDTHS;
  children: ReactNode;
}) {
  return (
    <div className={cn("mx-auto flex w-full flex-col gap-6 px-4 py-8 md:py-10", WIDTHS[width])}>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          {eyebrow && (
            <p className="mb-1 font-mono text-xs tracking-widest text-route uppercase">{eyebrow}</p>
          )}
          <h1 className="font-display text-2xl font-bold tracking-tight">{title}</h1>
          {description && <p className="mt-1.5 text-sm text-muted">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </header>
      {children}
    </div>
  );
}
