/**
 * Gösterim biçimleri. API zamanları UTC saklar; arayüz her zaman
 * Europe/Istanbul gösterir (kullanıcının tarayıcı saat diliminden bağımsız).
 */

export const TIME_ZONE = "Europe/Istanbul";
const LOCALE = "tr-TR";

const timeFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
});

const dayFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TIME_ZONE,
  day: "numeric",
  month: "long",
  weekday: "long",
});

const shortDayFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TIME_ZONE,
  day: "numeric",
  month: "short",
});

const isoDayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const moneyFormat = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: "TRY",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

/** "21:30" */
export function formatTime(iso: string): string {
  return timeFormat.format(new Date(iso));
}

/** "27 Aralık Pazar" */
export function formatDay(iso: string): string {
  return dayFormat.format(new Date(iso));
}

/** "27 Ara" */
export function formatShortDay(iso: string): string {
  return shortDayFormat.format(new Date(iso));
}

/** "480 ₺" / "₺480,50" (yerel ayara göre) */
export function formatMoney(amount: number): string {
  return moneyFormat.format(amount);
}

/** 455 -> "7 sa 35 dk" */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m} dk`;
  return m === 0 ? `${h} sa` : `${h} sa ${m} dk`;
}

/** Bir anın İstanbul takvimindeki günü: "2026-12-27". */
export function toIsoDay(date: Date): string {
  return isoDayFormat.format(date);
}

/** İstanbul'da bugünün tarihi: "2026-12-26". */
export function todayIsoDay(): string {
  return toIsoDay(new Date());
}

/** "2026-12-26" + 1 -> "2026-12-27". Saat dilimi hesabına girmeden takvim günü kaydırır. */
export function addDays(isoDay: string, days: number): string {
  const [y, m, d] = isoDay.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

/** "2026-12-27" -> "27 Aralık Pazar" */
export function formatIsoDay(isoDay: string): string {
  // Öğlen 12:00 UTC, İstanbul'da da aynı takvim gününe düşer.
  return formatDay(`${isoDay}T12:00:00Z`);
}

export function isIsoDay(value: string | null | undefined): value is string {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
}

const percentFormat = new Intl.NumberFormat(LOCALE, { style: "percent", maximumFractionDigits: 1 });

/** 0.425 -> "%42,5" */
export function formatPercent(ratio: number): string {
  return percentFormat.format(ratio);
}

/** "27 Ara 21:30" */
export function formatShortDateTime(iso: string): string {
  return `${formatShortDay(iso)} ${formatTime(iso)}`;
}

/**
 * Türkiye 2016'dan beri yaz saati uygulamaz; Europe/Istanbul sabit UTC+3'tür.
 * `datetime-local` alanı saat dilimi taşımadığı için dönüşüm bu sabitle yapılır
 * (tarayıcının saat diliminden bağımsız).
 */
const ISTANBUL_OFFSET = "+03:00";
const ISTANBUL_OFFSET_MS = 3 * 60 * 60 * 1000;

/** UTC ISO -> `datetime-local` değeri (İstanbul saati): "2026-12-27T21:30". */
export function toIstanbulInput(iso: string): string {
  return new Date(Date.parse(iso) + ISTANBUL_OFFSET_MS).toISOString().slice(0, 16);
}

/** `datetime-local` değeri (İstanbul saati) -> UTC ISO; değer bozuksa null. */
export function fromIstanbulInput(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const time = Date.parse(`${value}:00${ISTANBUL_OFFSET}`);
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}
