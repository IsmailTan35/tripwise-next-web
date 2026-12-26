import type { Metadata } from "next";
import { RoutesAdmin } from "@/components/admin/FleetLists";

export const metadata: Metadata = { title: "Yönetim: güzergâhlar" };

export default function Page() {
  return <RoutesAdmin />;
}
