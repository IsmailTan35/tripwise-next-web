import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = { title: "Giriş" };

export default function LoginPage() {
  return (
    // A client component using useSearchParams (?next=) needs a Suspense boundary.
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
