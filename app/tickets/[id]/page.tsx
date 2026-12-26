import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "@/components/shell";
import { TicketDetail } from "@/components/tickets/TicketDetail";

export const metadata: Metadata = { title: "Bilet ayrıntısı" };

export default function TicketDetailPage() {
  return (
    <Page eyebrow="Biletlerim" title="Bilet ayrıntısı" width="medium">
      <Suspense fallback={null}>
        <TicketDetail />
      </Suspense>
    </Page>
  );
}
