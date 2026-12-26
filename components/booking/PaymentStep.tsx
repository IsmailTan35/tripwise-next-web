"use client";

import { useRef, useState, type FormEvent } from "react";
import { Button, Field, Input, Notice, type NoticeTone } from "@/components/ui";
import {
  ApiError,
  errorMessage,
  PAYMENT_ERROR,
  payReservation,
  type PayReservationRequest,
  type Reservation,
} from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { nextAttempt, outcomeOf, type PaymentAttempt } from "./payment-attempt";

/**
 * Test cards of the mock payment service (tripwise-api README). The outcome is
 * decided by the card number; no real card number goes anywhere.
 */
const TEST_CARDS: ReadonlyArray<{ number: string; label: string; note: string }> = [
  { number: "4242 4242 4242 4242", label: "Başarılı", note: "Ödeme alınır, bilet kesilir" },
  { number: "4000 0000 0000 0002", label: "Reddedilir", note: "402: banka reddi" },
  { number: "4000 0000 0000 9995", label: "Yetersiz bakiye", note: "402" },
  { number: "4000 0000 0000 0044", label: "Yanıt vermez", note: "503: zaman aşımı" },
  { number: "4000 0000 0000 0051", label: "Yanıt kaybolur", note: "Tahsil eder, yanıtı gelmez" },
  { number: "4000 0000 0000 0069", label: "Yavaş", note: "Geç yanıt verir" },
];

type Fields = "cardHolderName" | "cardNumber" | "expiry" | "cvv";

type Failure = { tone: NoticeTone; title: string; detail: string; retrySameKey: boolean };

/** Same as the server-side check: 12-19 digits and the Luhn checksum. */
function isValidCardNumber(value: string): boolean {
  const digits = value.replace(/[\s-]/g, "");
  if (!/^\d{12,19}$/.test(digits)) return false;
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let digit = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
}

/** "1230" -> "12/30"; only digits are kept. */
function formatExpiry(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}

/** "4242424242424242" -> "4242 4242 4242 4242" */
function formatCardNumber(value: string): string {
  return value
    .replace(/\D/g, "")
    .slice(0, 19)
    .replace(/(.{4})(?=.)/g, "$1 ");
}

function parseExpiry(value: string): { month: number; year: number } | null {
  const match = /^(\d{2})\/(\d{2})$/.exec(value);
  if (!match) return null;
  const month = Number(match[1]);
  if (month < 1 || month > 12) return null;
  return { month, year: 2000 + Number(match[2]) };
}

/** The user-facing form of the error; 402, 503 and 409 are each explained separately. */
function describeFailure(err: unknown): Failure {
  const detail = errorMessage(err);
  const code = err instanceof ApiError ? err.code : undefined;

  if (code === PAYMENT_ERROR.declined) {
    return {
      tone: "danger",
      title: "Kart reddedildi",
      detail: `${detail} Ödeme alınmadı. Kart bilgisini düzeltip ya da başka bir kartla yeniden deneyebilirsiniz; koltuklarınız süre dolana kadar sizde.`,
      retrySameKey: false,
    };
  }
  if (code === PAYMENT_ERROR.gatewayTimeout) {
    return {
      tone: "warn",
      title: "Ödeme sağlayıcısı yanıt vermedi",
      detail:
        "Sonuç bilinmiyor: ödeme alınmış da olabilir. Aynı deneme anahtarıyla yeniden deneyin; ödeme alındıysa aynı sonuç döner, kartınızdan ikinci kez çekim yapılmaz.",
      retrySameKey: true,
    };
  }
  if (code === PAYMENT_ERROR.inProgress) {
    return {
      tone: "info",
      title: "Ödemeniz işleniyor",
      detail:
        "Bu rezervasyon için gönderdiğiniz ödeme hâlâ işleniyor. Birkaç saniye sonra aynı deneme anahtarıyla sonucu yeniden sorun; yeni bir ödeme başlatılmaz.",
      retrySameKey: true,
    };
  }
  if (code === PAYMENT_ERROR.keyReused) {
    return {
      tone: "danger",
      title: "Deneme anahtarı başka bir istekte kullanılmış",
      detail: "Yeni bir anahtar üretildi; lütfen yeniden deneyin.",
      retrySameKey: false,
    };
  }
  if (err instanceof ApiError && err.kind === "network") {
    return {
      tone: "warn",
      title: "Bağlantı koptu",
      detail:
        "İsteğiniz sunucuya ulaşmış olabilir. Aynı deneme anahtarıyla yeniden deneyin; ödeme alındıysa aynı sonuç döner, kart ikinci kez çekilmez.",
      retrySameKey: true,
    };
  }
  if (err instanceof ApiError && (err.kind === "server" || err.kind === "rateLimited")) {
    return { tone: "warn", title: "Ödeme tamamlanamadı", detail, retrySameKey: true };
  }
  return { tone: "danger", title: "Ödeme tamamlanamadı", detail, retrySameKey: false };
}

/**
 * Payment step (MOCK payment service). Calls `POST /api/reservations/{id}/payments`;
 * the `Idempotency-Key` header is required.
 *
 * The key's lifecycle lives in `./payment-attempt.ts`; this component does only
 * two things: before submitting it gets the attempt with `nextAttempt`, after an
 * error it decides with `outcomeOf` whether to keep the key.
 */
export function PaymentStep({
  reservation,
  defaultCardHolder,
  disabled,
  onPaid,
  onStale,
}: {
  reservation: Reservation;
  defaultCardHolder: string;
  /** The form locks when the hold expires. */
  disabled?: boolean;
  onPaid: (reservation: Reservation) => void;
  /** The reservation is no longer payable (409): the parent component reloads it. */
  onStale: (message: string) => void;
}) {
  const [values, setValues] = useState<Record<Fields, string>>({
    cardHolderName: defaultCardHolder,
    cardNumber: "",
    expiry: "",
    cvv: "",
  });
  const [errors, setErrors] = useState<Partial<Record<Fields, string>>>({});
  const [failure, setFailure] = useState<Failure | null>(null);
  const [submitting, setSubmitting] = useState(false);

  /**
   * The current payment attempt (key + body fingerprint). The `ref` is the source of truth:
   * two submissions in a row see the same key without waiting for the same render.
   * `shownAttempt` is only for the "deneme anahtarı" line on screen.
   */
  const attemptRef = useRef<PaymentAttempt | null>(null);
  const [shownAttempt, setShownAttempt] = useState<PaymentAttempt | null>(null);
  /** Swallows a second submission (double click, Enter) while waiting for the response. */
  const inFlight = useRef(false);

  const set = (field: Fields, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const validate = (): Partial<Record<Fields, string>> => {
    const found: Partial<Record<Fields, string>> = {};
    if (!values.cardHolderName.trim()) found.cardHolderName = "Kart üzerindeki adı girin";
    if (!isValidCardNumber(values.cardNumber)) found.cardNumber = "Kart numarası geçersiz";
    if (!parseExpiry(values.expiry)) found.expiry = "AA/YY biçiminde girin";
    if (!/^\d{3,4}$/.test(values.cvv)) found.cvv = "3 ya da 4 rakam";
    return found;
  };

  const submit = async () => {
    if (inFlight.current || disabled) return;
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const expiry = parseExpiry(values.expiry)!;
    const body: PayReservationRequest = {
      cardNumber: values.cardNumber.replace(/\s/g, ""),
      cardHolderName: values.cardHolderName.trim(),
      expiryMonth: expiry.month,
      expiryYear: expiry.year,
      cvv: values.cvv,
    };

    // IDEMPOTENCY: if the form has not changed, the previous attempt's key is reused
    // (a retry); if it has, a new key is generated. The key is generated nowhere else.
    const attempt = nextAttempt(attemptRef.current, reservation.id, body);
    attemptRef.current = attempt;
    setShownAttempt(attempt);

    inFlight.current = true;
    setSubmitting(true);
    setFailure(null);
    try {
      const payment = await payReservation(reservation.id, body, attempt.key);
      attemptRef.current = null; // the attempt completed successfully
      onPaid(payment.reservation);
    } catch (err) {
      const outcome = outcomeOf(err);
      if (outcome === "stale") {
        attemptRef.current = null;
        onStale(errorMessage(err));
        return;
      }
      // "same-key": the outcome is unknown, the key is KEPT; the next submission goes with the same key.
      // "new-key": a definitive response arrived, the attempt is over; the next submission generates a new key.
      if (outcome === "new-key") attemptRef.current = null;

      if (err instanceof ApiError && err.kind === "validation") {
        const fields = err.fieldErrors;
        setErrors({
          cardHolderName: fields.cardHolderName,
          cardNumber: fields.cardNumber,
          expiry: fields.expiryMonth ?? fields.expiryYear,
          cvv: fields.cvv,
        });
      }
      setFailure(describeFailure(err));
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submit();
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      <div>
        <h2 className="font-display text-lg font-bold">Ödeme</h2>
        <p className="mt-1 text-sm text-muted">
          Ödeme tamamlanınca rezervasyon kesinleşir ve bilet numaralarınız üretilir.
        </p>
      </div>

      <Notice tone="warn" icon="info" title="Sahte ödeme: gerçek kart bilgisi girmeyin">
        Bu proje gerçek bir ödeme sağlayıcısına bağlı değildir; para çekilmez. Aşağıdaki test
        kartlarından birini seçin. Son kullanma tarihi ve güvenlik kodu için herhangi bir değer
        olur (ör. 12/30 ve 123).
        <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
          {TEST_CARDS.map((card) => (
            <li key={card.number}>
              <button
                type="button"
                disabled={disabled || submitting}
                onClick={() => {
                  setValues((prev) => ({
                    ...prev,
                    cardNumber: card.number,
                    expiry: prev.expiry || "12/30",
                    cvv: prev.cvv || "123",
                  }));
                  setErrors({});
                }}
                className="flex w-full flex-col rounded-md border border-line bg-surface px-2.5 py-1.5 text-left transition-colors hover:border-route disabled:opacity-50"
              >
                <span className="font-mono text-xs text-fg">{card.number}</span>
                <span className="text-xs">
                  <span className="font-semibold text-fg">{card.label}</span> · {card.note}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Notice>

      <fieldset disabled={disabled || submitting} className="grid gap-3 sm:grid-cols-2">
        <legend className="sr-only">Kart bilgileri</legend>
        <Field label="Kart üzerindeki ad" error={errors.cardHolderName} className="sm:col-span-2">
          <Input
            name="cardHolderName"
            autoComplete="off"
            maxLength={150}
            value={values.cardHolderName}
            onChange={(e) => set("cardHolderName", e.target.value)}
            aria-invalid={!!errors.cardHolderName}
          />
        </Field>
        <Field label="Kart numarası" error={errors.cardNumber} className="sm:col-span-2">
          <Input
            name="cardNumber"
            autoComplete="off"
            inputMode="numeric"
            placeholder="4242 4242 4242 4242"
            className="font-mono"
            value={values.cardNumber}
            onChange={(e) => set("cardNumber", formatCardNumber(e.target.value))}
            aria-invalid={!!errors.cardNumber}
          />
        </Field>
        <Field label="Son kullanma (AA/YY)" error={errors.expiry}>
          <Input
            name="expiry"
            autoComplete="off"
            inputMode="numeric"
            placeholder="12/30"
            className="font-mono"
            value={values.expiry}
            onChange={(e) => set("expiry", formatExpiry(e.target.value))}
            aria-invalid={!!errors.expiry}
          />
        </Field>
        <Field label="Güvenlik kodu" error={errors.cvv}>
          <Input
            name="cvv"
            autoComplete="off"
            inputMode="numeric"
            placeholder="123"
            className="font-mono"
            maxLength={4}
            value={values.cvv}
            onChange={(e) => set("cvv", e.target.value.replace(/\D/g, ""))}
            aria-invalid={!!errors.cvv}
          />
        </Field>
      </fieldset>

      {failure && (
        <Notice
          tone={failure.tone}
          title={failure.title}
          action={
            failure.retrySameKey && (
              <Button
                size="sm"
                icon="refresh"
                loading={submitting}
                disabled={disabled}
                onClick={() => void submit()}
              >
                Aynı anahtarla yeniden dene
              </Button>
            )
          }
        >
          {failure.detail}
        </Notice>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Interview demo: the screen shows that the key does not change on a retry. */}
        <p className="font-mono text-xs text-muted" data-testid="idempotency-key">
          {shownAttempt ? (
            <>
              Idempotency-Key: {shownAttempt.key.slice(0, 8)}… · {shownAttempt.sends}. gönderim
            </>
          ) : (
            "Idempotency-Key ilk gönderimde üretilir"
          )}
        </p>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          icon="lock"
          loading={submitting}
          disabled={disabled}
        >
          {formatMoney(reservation.totalAmount)} öde
        </Button>
      </div>
    </form>
  );
}
