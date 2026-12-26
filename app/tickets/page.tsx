import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "@/components/shell";
import { TicketList } from "@/components/tickets/TicketList";

export const metadata: Metadata = { title: "Biletlerim" };

export default function TicketsPage() {
  return (
    <Page
      eyebrow="Hesabım"
      title="Biletlerim"
      description="Rezervasyonlarınız, biletleriniz ve tamamlanmayı bekleyen koltuk tutmalarınız."
      width="medium"
    >
      {/* The filter and the page live in the URL; a component using useSearchParams needs a Suspense boundary. */}
      <Suspense fallback={null}>
        <TicketList />
      </Suspense>
    </Page>
  );
}
