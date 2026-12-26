import type { Metadata } from "next";
import { Suspense } from "react";
import { AssistantChat } from "@/components/assistant/AssistantChat";

export const metadata: Metadata = { title: "Asistan" };

export default function AssistantPage() {
  return (
    // The conversation id lives in the URL (?c=); a component using useSearchParams needs a Suspense boundary.
    <Suspense fallback={null}>
      <AssistantChat />
    </Suspense>
  );
}
