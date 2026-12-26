import type { Metadata } from "next";
import { OccupancyReport } from "@/components/admin/OccupancyReport";

export const metadata: Metadata = { title: "Yönetim: doluluk raporu" };

export default function Page() {
  return <OccupancyReport />;
}
