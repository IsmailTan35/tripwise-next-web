"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, Field, Input, useToast } from "@/components/ui";
import { API_MOCK, toFormErrors } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { check, collectErrors, email, hasErrors, required, type FieldErrors } from "@/lib/validation";
import { AuthCard } from "./AuthCard";

/** Demo accounts in mock data mode; not shown with the real API. */
const MOCK_ACCOUNTS = [
  { label: "Yolcu", email: "yolcu@tripwise.test" },
  { label: "Firma yetkilisi", email: "firma@tripwise.test" },
  { label: "Yönetici", email: "admin@tripwise.test" },
];
const MOCK_PASSWORD = "Tripwise1";

const FIELDS = ["email", "password"] as const;
type Fields = (typeof FIELDS)[number];

export function LoginForm() {
  const { login } = useAuth();
  const toast = useToast();
  const next = useSearchParams().get("next");

  const [values, setValues] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState<FieldErrors<Fields>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const set = (field: Fields) => (e: { target: { value: string } }) => {
    setValues((prev) => ({ ...prev, [field]: e.target.value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const found = collectErrors<Fields>({
      email: check(values.email, required("E-posta adresinizi girin"), email()),
      password: check(values.password, required("Parolanızı girin")),
    });
    setErrors(found);
    setFormError(null);
    if (hasErrors(found)) return;

    setSubmitting(true);
    try {
      const user = await login({ email: values.email.trim(), password: values.password });
      toast({ title: `Hoş geldiniz, ${user.fullName}`, tone: "ok" });
      // RouteGuard does the redirect: once signed in it moves from the "guest" page to the ?next address.
    } catch (err) {
      // Field errors (400) go under the matching field; a wrong password (401), a locked
      // account (403) and the attempt limit (429) land in the general notice.
      const failure = toFormErrors(err, FIELDS);
      setErrors(failure.fields);
      setFormError(failure.message);
      setSubmitting(false);
    }
  };

  const registerHref = next ? `/register?next=${encodeURIComponent(next)}` : "/register";

  return (
    <AuthCard
      title="Giriş yap"
      description="Biletlerinizi görmek ve asistanı kullanmak için hesabınıza girin."
      footer={
        <>
          Hesabınız yok mu?{" "}
          <Link href={registerHref} className="font-semibold text-accent underline-offset-2 hover:underline">
            Kayıt olun
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <Field label="E-posta" error={errors.email}>
          <Input
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            value={values.email}
            onChange={set("email")}
            aria-invalid={!!errors.email}
          />
        </Field>
        <Field label="Parola" error={errors.password}>
          <Input
            type="password"
            name="password"
            autoComplete="current-password"
            value={values.password}
            onChange={set("password")}
            aria-invalid={!!errors.password}
          />
        </Field>
        {formError && (
          <p role="alert" className="rounded-md bg-danger/12 px-3 py-2 text-sm text-danger">
            {formError}
          </p>
        )}
        <Button type="submit" variant="primary" size="lg" loading={submitting}>
          Giriş yap
        </Button>
      </form>

      {API_MOCK && (
        <div className="mt-5 rounded-md border border-dashed border-line p-3 text-xs text-muted">
          <p className="font-semibold text-fg">Sahte veri kipi: deneme hesapları</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {MOCK_ACCOUNTS.map((account) => (
              <li key={account.email}>
                <button
                  type="button"
                  onClick={() => {
                    setValues({ email: account.email, password: MOCK_PASSWORD });
                    setErrors({});
                    setFormError(null);
                  }}
                  className="rounded-full bg-raised px-2.5 py-1 font-semibold text-fg hover:bg-line"
                >
                  {account.label}
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-2">Bir hesaba tıklayınca form dolar; ardından &quot;Giriş yap&quot;a basın.</p>
        </div>
      )}
    </AuthCard>
  );
}
