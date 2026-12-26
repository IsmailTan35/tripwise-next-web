import type { ReactNode } from "react";
import { TicketCard } from "@/components/ui";

/** Giriş ve kayıt sayfalarının ortak çerçevesi: bilet görünümlü kart. */
export function AuthCard({
  title,
  description,
  footer,
  children,
}: {
  title: string;
  description: string;
  /** Koçan: diğer sayfaya geçiş bağlantısı. */
  footer: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
      <TicketCard orientation="stacked" stubClassName="text-center text-sm" stub={footer}>
        <p className="font-mono text-xs tracking-widest text-route uppercase">Hesap</p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight">{title}</h1>
        <p className="mt-1.5 mb-6 text-sm text-muted">{description}</p>
        {children}
      </TicketCard>
    </div>
  );
}
