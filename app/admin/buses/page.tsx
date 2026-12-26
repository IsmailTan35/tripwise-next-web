import type { Metadata } from "next";
import { BusesAdmin } from "@/components/admin/FleetLists";

export const metadata: Metadata = { title: "Yönetim: otobüsler" };

export default function Page() {
  return <BusesAdmin />;
}
