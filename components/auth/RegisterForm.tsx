"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, Field, Input, useToast } from "@/components/ui";
import { ApiError, toFormErrors } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import {
  check,
  collectErrors,
  email,
  hasErrors,
  minLength,
  password,
  required,
  type FieldErrors,
} from "@/lib/validation";
import { AuthCard } from "./AuthCard";

type Fields = "fullName" | "email" | "password" | "passwordRepeat";

/** The fields the API validates (and may return errors for). */
const API_FIELDS = ["fullName", "email", "password"] as const;

const EMPTY: Record<Fields, string> = { fullName: "", email: "", password: "", passwordRepeat: "" };

export function RegisterForm() {
  const { register } = useAuth();
  const toast = useToast();
  const next = useSearchParams().get("next");

  const [values, setValues] = useState(EMPTY);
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
      fullName: check(values.fullName, required("Adınızı ve soyadınızı girin"), minLength(2)),
      email: check(values.email, required("E-posta adresinizi girin"), email()),
      password: check(values.password, required("Bir parola belirleyin"), password()),
      passwordRepeat:
        values.passwordRepeat === values.password ? null : "Parolalar birbiriyle aynı değil",
    });
    setErrors(found);
    setFormError(null);
    if (hasErrors(found)) return;

    setSubmitting(true);
    try {
      await register({
        fullName: values.fullName.trim(),
        email: values.email.trim(),
        password: values.password,
      });
      toast({ title: "Hesabınız oluşturuldu", tone: "ok" });
      // RouteGuard does the redirect (see LoginForm).
    } catch (err) {
      const failure = toFormErrors(err, API_FIELDS);
      // "Bu e-posta kayıtlı" (409) does not arrive as a field error; it is still shown under the matching field.
      const emailTaken = err instanceof ApiError && err.code === "auth.email_taken";
      if (emailTaken) failure.fields.email = failure.message;
      setErrors(failure.fields);
      setFormError(emailTaken ? null : failure.message);
      setSubmitting(false);
    }
  };

  const loginHref = next ? `/login?next=${encodeURIComponent(next)}` : "/login";

  return (
    <AuthCard
      title="Kayıt ol"
      description="Bilet almak ve yolculuklarınızı tek yerden izlemek için hesap açın."
      footer={
        <>
          Zaten hesabınız var mı?{" "}
          <Link href={loginHref} className="font-semibold text-accent underline-offset-2 hover:underline">
            Giriş yapın
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <Field label="Ad soyad" error={errors.fullName}>
          <Input
            name="fullName"
            autoComplete="name"
            value={values.fullName}
            onChange={set("fullName")}
            aria-invalid={!!errors.fullName}
          />
        </Field>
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
        <Field
          label="Parola"
          error={errors.password}
          hint="En az 8 karakter; büyük harf, küçük harf ve rakam içermeli."
        >
          <Input
            type="password"
            name="password"
            autoComplete="new-password"
            value={values.password}
            onChange={set("password")}
            aria-invalid={!!errors.password}
          />
        </Field>
        <Field label="Parola (yeniden)" error={errors.passwordRepeat}>
          <Input
            type="password"
            name="passwordRepeat"
            autoComplete="new-password"
            value={values.passwordRepeat}
            onChange={set("passwordRepeat")}
            aria-invalid={!!errors.passwordRepeat}
          />
        </Field>
        {formError && (
          <p role="alert" className="rounded-md bg-danger/12 px-3 py-2 text-sm text-danger">
            {formError}
          </p>
        )}
        <Button type="submit" variant="primary" size="lg" loading={submitting}>
          Hesap oluştur
        </Button>
      </form>
    </AuthCard>
  );
}
