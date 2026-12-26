import type { Metadata } from "next";
import { TripDetailView } from "@/components/trips/TripDetailView";

export const metadata: Metadata = { title: "Koltuk seçimi" };

export default function TripDetailPage() {
  return <TripDetailView />;
}
