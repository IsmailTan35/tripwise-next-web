"use client";

import { useState, type FormEvent } from "react";
import { Button, Field, Input, Notice, Select } from "@/components/ui";
import {
  ApiError,
  confirmAssistantDraft,
  confirmReservation,
  errorMessage,
  type Gender,
  type Reservation,
  type User,
} from "@/lib/api";
import { email as emailRule } from "@/lib/validation";
import { GENDER_OPTIONS, seatKind } from "./reservation-ui";

type PassengerValues = { firstName: string; lastName: string; gender: Gender };

const NAME_MAX = 100;

/** "Ayşe Nur Yılmaz" -> ["Ayşe Nur", "Yılmaz"]; with a single word the last name stays empty. */
function splitFullName(fullName: string): [firstName: string, lastName: string] {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length < 2) return [parts[0] ?? "", ""];
  return [parts.slice(0, -1).join(" "), parts[parts.length - 1]];
}

function without(record: Record<string, string>, key: string): Record<string, string> {
  const next = { ...record };
  delete next[key];
  return next;
}

/**
 * Passenger details step: first name, last name and gender for each seat in the reservation.
 * The first seat comes prefilled with the account holder's name (business rule: the
 * default passenger is the account holder). On submit `POST /confirm` is called and the
 * reservation moves to the "awaiting payment" state; the hold is NOT extended.
 */
export function PassengerStep({
  reservation,
  user,
  disabled,
  onConfirmed,
  onStale,
}: {
  reservation: Reservation;
  user: User | null;
  /** The form locks when the hold expires. */
  disabled?: boolean;
  onConfirmed: (reservation: Reservation) => void;
  /** The reservation is no longer eligible for this step (409): the parent component reloads it. */
  onStale: (message: string) => void;
}) {
  const [passengers, setPassengers] = useState<PassengerValues[]>(() => {
    const [firstName, lastName] = splitFullName(user?.fullName ?? "");
    return reservation.items.map((item, index) => ({
      firstName: item.passenger?.firstName ?? (index === 0 ? firstName : ""),
      lastName: item.passenger?.lastName ?? (index === 0 ? lastName : ""),
      gender: item.passenger?.gender ?? "Unspecified",
    }));
  });
  const [contactEmail, setContactEmail] = useState(reservation.contactEmail ?? user?.email ?? "");
  const [contactPhone, setContactPhone] = useState(reservation.contactPhone ?? "");
  // The keys match the API's field paths: "passengers[0].firstName", "contactEmail".
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const setPassenger = (index: number, patch: Partial<PassengerValues>) => {
    setPassengers((prev) => prev.map((p, i) => (i === index ? { ...p, ...patch } : p)));
    setErrors((prev) => {
      const next = { ...prev };
      for (const field of Object.keys(patch)) delete next[`passengers[${index}].${field}`];
      return next;
    });
  };

  const validate = (): Record<string, string> => {
    const found: Record<string, string> = {};
    passengers.forEach((p, index) => {
      if (!p.firstName.trim()) found[`passengers[${index}].firstName`] = "Yolcu adı zorunlu";
      if (!p.lastName.trim()) found[`passengers[${index}].lastName`] = "Yolcu soyadı zorunlu";
    });
    if (contactEmail.trim()) {
      const message = emailRule()(contactEmail);
      if (message) found.contactEmail = message;
    }
    return found;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      // An assistant draft goes through its own confirmation endpoint (only the user can call it);
      // a draft created on the web goes through the reservation endpoint. Body and result are the same.
      const confirm =
        reservation.source === "Assistant" ? confirmAssistantDraft : confirmReservation;
      const confirmed = await confirm(reservation.id, {
        passengers: reservation.items.map((item, index) => ({
          seatNumber: item.seatNumber,
          firstName: passengers[index].firstName.trim(),
          lastName: passengers[index].lastName.trim(),
          gender: passengers[index].gender,
        })),
        contactEmail: contactEmail.trim() || undefined,
        contactPhone: contactPhone.trim() || undefined,
      });
      onConfirmed(confirmed);
    } catch (err) {
      if (err instanceof ApiError && (err.kind === "conflict" || err.kind === "notFound")) {
        // The hold has expired or the reservation moved on in another tab: show the current state.
        onStale(err.message);
        return;
      }
      if (err instanceof ApiError && err.kind === "validation") {
        setErrors(err.fieldErrors);
        const known = Object.keys(err.fieldErrors).some(
          (key) => key.startsWith("passengers[") || key === "contactEmail" || key === "contactPhone",
        );
        // Do not lose a field error that has no counterpart in the form.
        setFormError(known ? null : Object.values(err.fieldErrors).join(" ") || err.message);
      } else {
        setFormError(errorMessage(err));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      <div>
        <h2 className="font-display text-lg font-bold">Yolcu bilgileri</h2>
        <p className="mt-1 text-sm text-muted">
          Her koltuk için yolcunun adını ve soyadını girin. Bilet bu adlara düzenlenir.
        </p>
      </div>

      {reservation.items.map((item, index) => {
        const firstNameError = errors[`passengers[${index}].firstName`];
        const lastNameError = errors[`passengers[${index}].lastName`];
        return (
          <fieldset
            key={item.id}
            disabled={disabled || submitting}
            className="rounded-lg border border-line p-3 md:p-4"
          >
            <legend className="flex items-center gap-2 px-1 text-sm font-semibold">
              <span className="flex size-7 items-center justify-center rounded-md bg-route font-mono text-xs text-route-fg">
                {item.seatNumber}
              </span>
              {index + 1}. yolcu
              <span className="font-normal text-muted">· {seatKind(item)}</span>
            </legend>
            <div className="grid gap-3 sm:grid-cols-[1fr_1fr_11rem]">
              <Field label="Ad" error={firstNameError}>
                <Input
                  name={`passengers[${index}].firstName`}
                  autoComplete={index === 0 ? "given-name" : "off"}
                  maxLength={NAME_MAX}
                  value={passengers[index].firstName}
                  onChange={(e) => setPassenger(index, { firstName: e.target.value })}
                  aria-invalid={!!firstNameError}
                />
              </Field>
              <Field label="Soyad" error={lastNameError}>
                <Input
                  name={`passengers[${index}].lastName`}
                  autoComplete={index === 0 ? "family-name" : "off"}
                  maxLength={NAME_MAX}
                  value={passengers[index].lastName}
                  onChange={(e) => setPassenger(index, { lastName: e.target.value })}
                  aria-invalid={!!lastNameError}
                />
              </Field>
              <Field label="Cinsiyet" error={errors[`passengers[${index}].gender`]}>
                <Select
                  name={`passengers[${index}].gender`}
                  options={GENDER_OPTIONS}
                  value={passengers[index].gender}
                  onChange={(e) => setPassenger(index, { gender: e.target.value as Gender })}
                />
              </Field>
            </div>
          </fieldset>
        );
      })}

      <fieldset disabled={disabled || submitting} className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-semibold">İletişim</legend>
        <Field
          label="E-posta"
          hint="Bilet bu adrese gönderilir."
          error={errors.contactEmail}
        >
          <Input
            type="email"
            name="contactEmail"
            autoComplete="email"
            inputMode="email"
            value={contactEmail}
            onChange={(e) => {
              setContactEmail(e.target.value);
              setErrors((prev) => without(prev, "contactEmail"));
            }}
            aria-invalid={!!errors.contactEmail}
          />
        </Field>
        <Field label="Telefon (isteğe bağlı)" error={errors.contactPhone}>
          <Input
            type="tel"
            name="contactPhone"
            autoComplete="tel"
            inputMode="tel"
            maxLength={30}
            value={contactPhone}
            onChange={(e) => {
              setContactPhone(e.target.value);
              setErrors((prev) => without(prev, "contactPhone"));
            }}
            aria-invalid={!!errors.contactPhone}
          />
        </Field>
      </fieldset>

      {formError && <Notice tone="danger" title={formError} />}

      <Button
        type="submit"
        variant="primary"
        size="lg"
        icon="arrowRight"
        loading={submitting}
        disabled={disabled}
        className="self-end"
      >
        Ödemeye geç
      </Button>
    </form>
  );
}
