import type { Metadata } from "next";
import { Suspense } from "react";
import { SkeletonList } from "@/components/ui";
import { TripResults } from "@/components/trips/TripResults";

export const metadata: Metadata = { title: "Seferler" };

export default function TripsPage() {
  return (
    // The search state lives in the URL; a component using useSearchParams needs a Suspense boundary.
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-6xl px-4 py-8">
          <SkeletonList count={4} />
        </div>
      }
    >
      <TripResults />
    </Suspense>
  );
}
