/**
 * REZERVASYON SINIRI (bilinçli olarak sahte).
 *
 * Koltuk haritasındaki "Rezervasyona devam et" düğmesi buraya kadar gerçektir:
 * sefer, koltuk durumları ve fiyatlar API'den gelir. Bu dosyanın ötesi henüz
 * yoktur, çünkü `POST /api/reservations` (koltuk tutma) API'ye gelmedi.
 *
 * `beginCheckout` o uç noktanın yerini tutar: HİÇBİR istek atmaz, koltukları
 * TUTMAZ, yalnızca seçimi geri yansıtan bir taslak üretir. Arayüz bunu
 * kullanıcıdan gizlemez (bkz. TripDetailView, "Sahte adım" penceresi).
 *
 * Gerçeğe bağlarken (`web-booking` oturumu):
 *  1. `CHECKOUT_IS_MOCK` sabitini ve aşağıdaki sahte gövdeyi kaldırın,
 *  2. `beginCheckout` içinden `createReservation` (lib/api/reservations.ts) çağırın,
 *  3. 409'u (koltuk bu arada alınmış) ele alın: koltukları yeniden yükleyin,
 *  4. pencere yerine yolcu bilgisi / ödeme adımına yönlendirin.
 */

import type { TripSeat } from "@/lib/api";

/** true olduğu sürece "devam" adımı API'ye gitmez. */
export const CHECKOUT_IS_MOCK = true;

/** Koltuk tutma süresi (ROADMAP bölüm 5, iş kuralları). */
export const HOLD_MINUTES = 10;

/** Bir rezervasyonda en çok koltuk (ROADMAP bölüm 5, iş kuralları). */
export const MAX_SEATS_PER_RESERVATION = 5;

export type CheckoutRequest = {
  tripId: string;
  seats: ReadonlyArray<Pick<TripSeat, "number" | "price">>;
};

export type CheckoutDraft = {
  tripId: string;
  seatNumbers: number[];
  totalPrice: number;
  /** Gerçek akışta koltukların tutulacağı son an; burada yalnızca gösterim için. */
  expiresAt: string;
};

export async function beginCheckout(request: CheckoutRequest): Promise<CheckoutDraft> {
  // Gerçek isteğin gecikmesini taklit eder ki düğmenin "yükleniyor" durumu görülsün.
  await new Promise((resolve) => setTimeout(resolve, 400));
  return {
    tripId: request.tripId,
    seatNumbers: request.seats.map((seat) => seat.number),
    totalPrice: request.seats.reduce((sum, seat) => sum + seat.price, 0),
    expiresAt: new Date(Date.now() + HOLD_MINUTES * 60_000).toISOString(),
  };
}
