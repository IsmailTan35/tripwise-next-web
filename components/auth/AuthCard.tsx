import type { ReactNode } from "react";
import { TicketCard } from "@/components/ui";

/** Shared frame of the login and register pages: a ticket-styled card. */
export function AuthCard({
  title,
  description,
  footer,
  children,
}: {
  title: string;
  description: string;
  /** Stub: the link to switch to the other page. */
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
