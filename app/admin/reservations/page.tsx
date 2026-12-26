import type { Metadata } from "next";
import { ReservationsAdmin } from "@/components/admin/ReservationsAdmin";

export const metadata: Metadata = { title: "Yönetim: rezervasyonlar" };

export default function Page() {
  return <ReservationsAdmin />;
}
