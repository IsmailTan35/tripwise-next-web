/**
 * PAYMENT ATTEMPT AND IDEMPOTENCY KEY
 *
 * Problem: after the "Öde" request has left, the response can get lost (the network
 * dropped, the provider timed out, the user clicked twice). The client cannot know
 * whether the money was taken; if it blindly resends, the card may be charged
 * twice.
 *
 * Solution: an `Idempotency-Key` is generated for each payment ATTEMPT and every
 * submission of that attempt carries the SAME key. The server processes the key the
 * first time it sees it and returns the stored response afterwards.
 *
 * What is an "attempt"? A try at paying for the same reservation with the same card
 * details. The rules are in this file and no key is generated anywhere else:
 *
 *   1. The key is generated once, on the FIRST submission of the attempt (`nextAttempt`).
 *   2. On a resubmission (double click, network error, 503, "payment in progress")
 *      the SAME key is used if the form has not changed; only the counter goes up.
 *   3. If the user changes the card details it is a new attempt: a new key.
 *      (Sending the same key with a different body returns 422 `idempotency.key_reused` from the server.)
 *   4. When the attempt ends with a definitive response (`outcomeOf` -> "new-key") the key
 *      is dropped; e.g. a card decline (402) is a stored response, the same key always
 *      returns the same decline.
 */

import {
  ApiError,
  newIdempotencyKey,
  PAYMENT_ERROR,
  RESERVATION_ERROR,
  type PayReservationRequest,
} from "@/lib/api";

export type PaymentAttempt = {
  /** The value sent in the `Idempotency-Key` header. */
  key: string;
  /** Fingerprint of the request body the key is bound to; if it changes, so does the attempt. */
  fingerprint: string;
  /** How many times it was sent with this key (1 = first submission). For display only. */
  sends: number;
};

/** Stable fingerprint of the body. Spaces and dashes in the card number make no difference (the server strips them too). */
export function fingerprintOf(reservationId: string, body: PayReservationRequest): string {
  return JSON.stringify([
    reservationId,
    body.cardNumber.replace(/[\s-]/g, ""),
    body.cardHolderName.trim(),
    body.expiryMonth,
    body.expiryYear,
    body.cvv,
  ]);
}

/**
 * Returns the attempt for the request about to be sent: the SAME key if the request
 * matches the previous one (the counter goes up), otherwise a new key. This is the only place the key is generated.
 */
export function nextAttempt(
  current: PaymentAttempt | null,
  reservationId: string,
  body: PayReservationRequest,
): PaymentAttempt {
  const fingerprint = fingerprintOf(reservationId, body);
  if (current && current.fingerprint === fingerprint) {
    return { ...current, sends: current.sends + 1 };
  }
  return { key: newIdempotencyKey(), fingerprint, sends: 1 };
}

/**
 * What to do after a payment error:
 *  - "same-key": the outcome is unknown or the request is still being processed. The key is KEPT;
 *    when the user retries the same key is sent and the card is not charged a second time.
 *  - "new-key": the server gave a definitive response (decline, validation, key conflict).
 *    The attempt is over; the next submission generates a new key.
 *  - "stale": the reservation is no longer payable (expired, already paid,
 *    cancelled). The payment form closes and the reservation is reloaded.
 */
export type PaymentFailure = "same-key" | "new-key" | "stale";

export function outcomeOf(err: unknown): PaymentFailure {
  // The safest assumption for a non-ApiError error (e.g. a bug) too: the request may have gone out.
  if (!(err instanceof ApiError)) return "same-key";

  switch (err.code) {
    case PAYMENT_ERROR.gatewayTimeout: // 503: the charge may have gone through
    case PAYMENT_ERROR.inProgress: // 409: the first request is still running
      return "same-key";
    case PAYMENT_ERROR.declined: // 402
    case PAYMENT_ERROR.keyReused: // 422
      return "new-key";
    case PAYMENT_ERROR.notPayable:
    case PAYMENT_ERROR.reservationChanged:
    case RESERVATION_ERROR.expired:
      return "stale";
  }

  // Errors without a code: on a network error, 5xx and 429 it is unknown whether the request
  // reached the server; the key is kept. A 4xx is a definitive response.
  if (err.kind === "network" || err.kind === "server" || err.kind === "rateLimited") {
    return "same-key";
  }
  if (err.kind === "notFound" || err.kind === "conflict") return "stale";
  return "new-key";
}
