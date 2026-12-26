/**
 * ÖDEME DENEMESİ VE IDEMPOTENCY ANAHTARI
 *
 * Sorun: "Öde" isteği yola çıktıktan sonra yanıt kaybolabilir (ağ koptu,
 * sağlayıcı zaman aşımına uğradı, kullanıcı iki kez tıkladı). İstemci parayı
 * çekilip çekilmediğini bilemez; körlemesine yeniden gönderirse kart iki kez
 * çekilebilir.
 *
 * Çözüm: her ödeme DENEMESİ için bir `Idempotency-Key` üretilir ve o denemenin
 * bütün gönderimleri AYNI anahtarı taşır. Sunucu anahtarı ilk gördüğünde işler,
 * sonrakilerde saklanan yanıtı döndürür.
 *
 * "Deneme" nedir? Aynı rezervasyon için aynı kart bilgisiyle yapılan ödeme
 * girişimi. Kurallar bu dosyadadır ve başka hiçbir yerde anahtar üretilmez:
 *
 *   1. Anahtar denemenin İLK gönderiminde bir kez üretilir (`nextAttempt`).
 *   2. Yeniden gönderimde (çift tıklama, ağ hatası, 503, "işlem sürüyor")
 *      form değişmediyse AYNI anahtar kullanılır; yalnızca sayaç artar.
 *   3. Kullanıcı kart bilgisini değiştirirse bu yeni bir denemedir: yeni anahtar.
 *      (Aynı anahtarı farklı gövdeyle göndermek sunucuda 422 `idempotency.key_reused` döner.)
 *   4. Deneme kesin bir yanıtla bitince (`outcomeOf` -> "new-key") anahtar
 *      bırakılır; ör. kart reddi (402) saklanan bir yanıttır, aynı anahtar hep
 *      aynı reddi döndürür.
 */

import {
  ApiError,
  newIdempotencyKey,
  PAYMENT_ERROR,
  RESERVATION_ERROR,
  type PayReservationRequest,
} from "@/lib/api";

export type PaymentAttempt = {
  /** `Idempotency-Key` başlığında giden değer. */
  key: string;
  /** Anahtarın bağlı olduğu istek gövdesinin özeti; değişirse deneme de değişir. */
  fingerprint: string;
  /** Bu anahtarla kaç kez gönderildi (1 = ilk gönderim). Yalnızca gösterim için. */
  sends: number;
};

/** Gövdenin kararlı özeti. Kart numarasındaki boşluk ve tire fark yaratmaz (sunucu da atar). */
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
 * Gönderilecek isteğin denemesini verir: istek öncekiyle aynıysa AYNI
 * anahtar (sayaç artar), değilse yeni anahtar. Anahtarın üretildiği tek yer burasıdır.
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
 * Bir ödeme hatasından sonra ne yapılacağı:
 *  - "same-key": sonuç bilinmiyor ya da istek hâlâ işleniyor. Anahtar KORUNUR;
 *    kullanıcı yeniden deneyince aynı anahtar gider, kart ikinci kez çekilmez.
 *  - "new-key": sunucu kesin yanıt verdi (ret, doğrulama, anahtar çakışması).
 *    Deneme bitti; sonraki gönderim yeni anahtar üretir.
 *  - "stale": rezervasyon artık ödenebilir değil (süresi doldu, zaten ödendi,
 *    iptal edildi). Ödeme formu kapanır, rezervasyon yeniden yüklenir.
 */
export type PaymentFailure = "same-key" | "new-key" | "stale";

export function outcomeOf(err: unknown): PaymentFailure {
  // ApiError olmayan hata (ör. kod hatası) için de en güvenli varsayım: istek gitmiş olabilir.
  if (!(err instanceof ApiError)) return "same-key";

  switch (err.code) {
    case PAYMENT_ERROR.gatewayTimeout: // 503: tahsilat yapılmış da olabilir
    case PAYMENT_ERROR.inProgress: // 409: ilk istek hâlâ çalışıyor
      return "same-key";
    case PAYMENT_ERROR.declined: // 402
    case PAYMENT_ERROR.keyReused: // 422
      return "new-key";
    case PAYMENT_ERROR.notPayable:
    case PAYMENT_ERROR.reservationChanged:
    case RESERVATION_ERROR.expired:
      return "stale";
  }

  // Kodsuz hatalar: ağ hatası, 5xx ve 429'da isteğin sunucuya ulaşıp ulaşmadığı
  // bilinmez; anahtar korunur. 4xx kesin yanıttır.
  if (err.kind === "network" || err.kind === "server" || err.kind === "rateLimited") {
    return "same-key";
  }
  if (err.kind === "notFound" || err.kind === "conflict") return "stale";
  return "new-key";
}
