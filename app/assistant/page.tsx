import type { Metadata } from "next";
import { AssistantPreview } from "@/components/assistant/AssistantPreview";

export const metadata: Metadata = { title: "Asistan" };

export default function AssistantPage() {
  return <AssistantPreview />;
}
