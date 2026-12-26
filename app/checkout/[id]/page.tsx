import type { Metadata } from "next";
import { CheckoutView } from "@/components/booking/CheckoutView";

export const metadata: Metadata = { title: "Rezervasyonu tamamla" };

export default function CheckoutPage() {
  return <CheckoutView />;
}
