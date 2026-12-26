import type { Metadata } from "next";
import { Suspense } from "react";
import { TripDetailView } from "@/components/trips/TripDetailView";

export const metadata: Metadata = { title: "Koltuk seçimi" };

export default function TripDetailPage() {
  return (
    // Koltuk seçimi URL'de yaşar (?seats=); useSearchParams kullanan bileşen Suspense sınırı ister.
    <Suspense fallback={null}>
      <TripDetailView />
    </Suspense>
  );
}
