/**
 * Rezervasyon ve ödeme uç noktaları. Akış üç adımdır:
 *
 *   1. `createReservation`  POST /api/reservations            -> Draft; koltuklar 10 dk tutulur
 *   2. `confirmReservation` POST /api/reservations/{id}/confirm -> PendingPayment; yolcular yazılır
 *   3. `payReservation`     POST /api/reservations/{id}/payments -> Confirmed; bilet numaraları üretilir
 *
 * Tipler çalışan API'nin şemasından türetilir (`Dto<"...">`). Enum'lar belgede
 * `integer` görünür ama tel üstünde adlarıyla gider ve gelir; bu yüzden elle
 * yazılmış birleşim tipleriyle daraltılır (bkz. README, "API tipleri").
 */

import { api } from "./client";
import type { Dto, Paged, PageQuery } from "./types";

export type ReservationStatus = "Draft" | "PendingPayment" | "Confirmed" | "Cancelled" | "Expired";

export type ReservationSource = "Web" | "Assistant";

export type Gender = "Unspecified" | "Female" | "Male";

export type PaymentStatus = "Pending" | "Succeeded" | "Failed" | "Refunded";

export type ReservationPassenger = Omit<Dto<"ReservationPassengerDto">, "gender"> & {
  gender: Gender;
};

export type ReservationItem = Omit<Dto<"ReservationItemDto">, "passenger"> & {
  /** Taslakta null; onay adımında yazılır. */
  passenger: ReservationPassenger | null;
};

/** Rezervasyonun taşıdığı sefer özeti (arama sonucundaki `TripSummary`'den dardır). */
export type ReservationTrip = Dto<"ReservationTripDto">;

export type Reservation = Omit<Dto<"ReservationDto">, "status" | "source" | "items"> & {
  status: ReservationStatus;
  source: ReservationSource;
  items: ReservationItem[];
};

export type CreateReservationRequest = {
  tripId: string;
  seatNumbers: number[];
};

export type PassengerInput = {
  seatNumber: number;
  firstName: string;
  lastName: string;
  gender: Gender;
};

export type ConfirmReservationRequest = {
  /** Rezervasyondaki HER koltuk için bir yolcu. */
  passengers: PassengerInput[];
  contactEmail?: string;
  contactPhone?: string;
};

/** Sahte ödeme servisine giden kart bilgisi; gerçek kart kullanılmaz. */
export type PayReservationRequest = {
  cardNumber: string;
  cardHolderName: string;
  expiryMonth: number;
  expiryYear: number;
  cvv: string;
};

export type Payment = Omit<Dto<"PaymentDto">, "status" | "reservation"> & {
  status: PaymentStatus;
  reservation: Reservation;
};

/** Şimdi iptal edilirse uygulanacak kesinti ve iade. */
export type RefundQuote = Dto<"RefundQuoteDto">;

export type ReservationCancellation = {
  reservation: Reservation;
  /** Ödenmemiş rezervasyonun iptalinde null. */
  refund: RefundQuote | null;
};

export type ReservationListQuery = PageQuery & { status?: ReservationStatus };

/**
 * API'nin `code` alanındaki hata kodları (ProblemDetails). Ekranlar hangi
 * durumu göstereceğine HTTP durumuna değil bu kodlara bakarak karar verir.
 */
export const RESERVATION_ERROR = {
  /** 409: seçilen koltuk satılmış ya da başkası tutuyor. */
  seatsUnavailable: "reservation.seats_unavailable",
  /** 409: koltuk tam şu anda başka bir istekte; yenileyip yeniden denenir. */
  seatsBusy: "reservation.seats_busy",
  /** 409: tutma süresi doldu. */
  expired: "reservation.expired",
  /** 409: taslak değil (başka sekmede onaylanmış olabilir). */
  notDraft: "reservation.not_draft",
} as const;

export const PAYMENT_ERROR = {
  /** 402: kart reddedildi. Yanıt saklanır; yeni deneme YENİ anahtar ister. */
  declined: "payment.declined",
  /** 503: sağlayıcı yanıt vermedi, sonuç bilinmiyor. AYNI anahtarla yeniden denenir. */
  gatewayTimeout: "payment.gateway_timeout",
  /** 409: aynı anahtarlı ilk istek hâlâ işleniyor. AYNI anahtarla yeniden denenir. */
  inProgress: "payment.in_progress",
  /** 409: rezervasyon ödenebilir durumda değil (zaten ödenmiş, iptal edilmiş ...). */
  notPayable: "payment.reservation_not_payable",
  /** 409: ödeme sırasında rezervasyon değişti ya da süresi doldu. */
  reservationChanged: "payment.reservation_changed",
  /** 422: anahtar daha önce FARKLI bir istek için kullanılmış. */
  keyReused: "idempotency.key_reused",
} as const;

/** Koltukları 10 dakika tutar ve Draft durumunda rezervasyon oluşturur. */
export function createReservation(body: CreateReservationRequest): Promise<Reservation> {
  return api.post<Reservation>("/api/reservations", body);
}

export function listReservations(
  query: ReservationListQuery = {},
  signal?: AbortSignal,
): Promise<Paged<Reservation>> {
  return api.get<Paged<Reservation>>("/api/reservations", { query, signal });
}

export function getReservation(id: string, signal?: AbortSignal): Promise<Reservation> {
  return api.get<Reservation>(`/api/reservations/${encodeURIComponent(id)}`, { signal });
}

/** Yolcu bilgilerini yazar; rezervasyon PendingPayment olur. Tutma süresini UZATMAZ. */
export function confirmReservation(
  id: string,
  body: ConfirmReservationRequest,
): Promise<Reservation> {
  return api.post<Reservation>(`/api/reservations/${encodeURIComponent(id)}/confirm`, body);
}

/**
 * Ödeme. `idempotencyKey` zorunludur ve çağıran taraf üretir: sunucu aynı
 * anahtarla gelen ikinci isteğe ilk yanıtı döndürür, kart iki kez çekilmez.
 * Anahtarın ne zaman üretilip ne zaman yenilendiği tek yerde durur:
 * `components/booking/payment-attempt.ts`.
 */
export function payReservation(
  id: string,
  body: PayReservationRequest,
  idempotencyKey: string,
  signal?: AbortSignal,
): Promise<Payment> {
  return api.post<Payment>(`/api/reservations/${encodeURIComponent(id)}/payments`, body, {
    idempotencyKey,
    signal,
  });
}

export function getCancellationQuote(id: string, signal?: AbortSignal): Promise<RefundQuote> {
  return api.get<RefundQuote>(`/api/reservations/${encodeURIComponent(id)}/cancellation-quote`, {
    signal,
  });
}

/** İptal eder; ödenmişse firmanın kuralına göre iade yapılır. */
export function cancelReservation(id: string, reason?: string): Promise<ReservationCancellation> {
  return api.post<ReservationCancellation>(
    `/api/reservations/${encodeURIComponent(id)}/cancel`,
    reason ? { reason } : {},
  );
}
