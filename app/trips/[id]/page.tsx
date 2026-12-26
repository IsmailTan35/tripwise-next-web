import type { Metadata } from "next";
import { Suspense } from "react";
import { TripDetailView } from "@/components/trips/TripDetailView";

export const metadata: Metadata = { title: "Koltuk seçimi" };

export default function TripDetailPage() {
  return (
    // The seat selection lives in the URL (?seats=); a component using useSearchParams needs a Suspense boundary.
    <Suspense fallback={null}>
      <TripDetailView />
    </Suspense>
  );
}
