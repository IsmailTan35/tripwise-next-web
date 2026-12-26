import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = { title: "Giriş" };

export default function LoginPage() {
  return (
    // useSearchParams (?next=) kullanan istemci bileşeni Suspense sınırı ister.
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
