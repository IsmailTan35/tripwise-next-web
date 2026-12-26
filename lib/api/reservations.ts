/**
 * Rezervasyon ve ödeme uç noktaları. Tipler ön taslaktır; akışın kendisi
 * (koltuk tutma, ödeme formu, biletlerim) dalga 3'te `web-booking`
 * oturumunda yazılacak ve bu dosya o oturuma aittir.
 */

import { api } from "./client";
import type { TripSummary } from "./trips";
import type { IsoDateTime, Money, Paged, PageQuery } from "./types";

export type ReservationStatus = "Draft" | "PendingPayment" | "Confirmed" | "Cancelled" | "Expired";

export type ReservationSource = "Web" | "Assistant";

export type PassengerInput = {
  fullName: string;
  /** Ön taslak: API'nin yolcudan hangi alanları isteyeceği henüz belli değil. */
  nationalId?: string;
  phone?: string;
};

export type ReservationItem = {
  seatNumber: number;
  passengerName: string | null;
  price: Money;
  /** Ödeme onaylanınca atanır. */
  ticketNumber: string | null;
};

export type Reservation = {
  id: string;
  /** PNR kodu. */
  pnr: string;
  status: ReservationStatus;
  source: ReservationSource;
  trip: TripSummary;
  items: ReservationItem[];
  totalPrice: Money;
  /** Koltukların tutulduğu son an; geçince rezervasyon Expired olur. */
  expiresAt: IsoDateTime | null;
  createdAt: IsoDateTime;
};

export type CreateReservationRequest = {
  tripId: string;
  seats: Array<{ seatNumber: number; passenger: PassengerInput }>;
};

export type PaymentRequest = {
  /** Sahte ödeme servisi için kart bilgisi; gerçek kart verisi kullanılmaz. */
  cardHolder: string;
  cardNumber: string;
  expiry: string;
  cvv: string;
};

export type Payment = {
  id: string;
  status: "Succeeded" | "Failed" | "Refunded";
  amount: Money;
  createdAt: IsoDateTime;
};

/** Koltukları tutar ve PendingPayment durumunda rezervasyon oluşturur. */
export function createReservation(body: CreateReservationRequest): Promise<Reservation> {
  return api.post<Reservation>("/api/reservations", body);
}

export function listReservations(
  query: PageQuery = {},
  signal?: AbortSignal,
): Promise<Paged<Reservation>> {
  return api.get<Paged<Reservation>>("/api/reservations", { query, signal });
}

export function getReservation(id: string, signal?: AbortSignal): Promise<Reservation> {
  return api.get<Reservation>(`/api/reservations/${encodeURIComponent(id)}`, { signal });
}

export function cancelReservation(id: string): Promise<Reservation> {
  return api.post<Reservation>(`/api/reservations/${encodeURIComponent(id)}/cancel`);
}

/**
 * Ödeme. `idempotencyKey` zorunludur: ödeme adımı açıldığında bir kez
 * `newIdempotencyKey()` ile üretin ve yeniden denemelerde AYNI anahtarı verin;
 * sunucu aynı anahtarla gelen ikinci isteğe ilk yanıtı döndürür.
 */
export function payReservation(
  id: string,
  body: PaymentRequest,
  idempotencyKey: string,
): Promise<Payment> {
  return api.post<Payment>(`/api/reservations/${encodeURIComponent(id)}/payments`, body, {
    idempotencyKey,
  });
}

