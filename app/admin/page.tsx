import type { Metadata } from "next";
import { Page } from "@/components/shell";
import { EmptyState } from "@/components/ui";

export const metadata: Metadata = { title: "Yönetim" };

/** Yer tutucu: yönetim ekranları dalga 3'te `web-assistant-admin` oturumunda yazılacak. */
export default function AdminPage() {
  return (
    <Page
      eyebrow="Yönetim"
      title="Firma yönetimi"
      description="Yalnızca firma yetkilileri ve yöneticiler bu bölümü görür."
      width="medium"
    >
      <EmptyState
        icon="sliders"
        title="Yakında"
        description="Firma, otobüs, güzergâh ve sefer yönetimi ile güzergâh bazında doluluk raporu bu bölüme eklenecek."
      />
    </Page>
  );
}
