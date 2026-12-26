import type { Metadata } from "next";
import { Page } from "@/components/shell";
import { ButtonLink, EmptyState } from "@/components/ui";

export const metadata: Metadata = { title: "Biletlerim" };

/** Yer tutucu: rezervasyon listesi dalga 3'te `web-booking` oturumunda yazılacak. */
export default function TicketsPage() {
  return (
    <Page
      eyebrow="Hesabım"
      title="Biletlerim"
      description="Rezervasyonlarınız ve biletleriniz burada listelenecek."
      width="medium"
    >
      <EmptyState
        icon="ticket"
        title="Yakında"
        description="Bilet listesi, PNR ile bilet ayrıntısı ve iptal işlemleri bu sayfaya eklenecek."
        action={
          <ButtonLink href="/" variant="primary" icon="search">
            Sefer ara
          </ButtonLink>
        }
      />
    </Page>
  );
}
