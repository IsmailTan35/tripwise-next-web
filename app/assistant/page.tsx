import type { Metadata } from "next";
import { Suspense } from "react";
import { AssistantChat } from "@/components/assistant/AssistantChat";

export const metadata: Metadata = { title: "Asistan" };

export default function AssistantPage() {
  return (
    // Konuşma kimliği URL'de yaşar (?c=); useSearchParams kullanan bileşen Suspense sınırı ister.
    <Suspense fallback={null}>
      <AssistantChat />
    </Suspense>
  );
}
