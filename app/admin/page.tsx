import type { Metadata } from "next";
import { TripsAdmin } from "@/components/admin/TripsAdmin";

export const metadata: Metadata = { title: "Yönetim: seferler" };

export default function Page() {
  return <TripsAdmin />;
}
