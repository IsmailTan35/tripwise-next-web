/**
 * Display formats. The API stores times in UTC; the UI always shows
 * Europe/Istanbul (regardless of the user's browser time zone).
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

/** "480 ₺" / "₺480,50" (depending on the locale) */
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

/** The day of an instant on the Istanbul calendar: "2026-12-27". */
export function toIsoDay(date: Date): string {
  return isoDayFormat.format(date);
}

/** Today's date in Istanbul: "2026-12-26". */
export function todayIsoDay(): string {
  return toIsoDay(new Date());
}

/** "2026-12-26" + 1 -> "2026-12-27". Shifts the calendar day without any time zone math. */
export function addDays(isoDay: string, days: number): string {
  const [y, m, d] = isoDay.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

/** "2026-12-27" -> "27 Aralık Pazar" */
export function formatIsoDay(isoDay: string): string {
  // Noon 12:00 UTC falls on the same calendar day in Istanbul too.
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
 * Turkey has not observed daylight saving time since 2016; Europe/Istanbul is a fixed UTC+3.
 * A `datetime-local` field carries no time zone, so the conversion uses this constant
 * (regardless of the browser's time zone).
 */
const ISTANBUL_OFFSET = "+03:00";
const ISTANBUL_OFFSET_MS = 3 * 60 * 60 * 1000;

/** UTC ISO -> `datetime-local` value (Istanbul time): "2026-12-27T21:30". */
export function toIstanbulInput(iso: string): string {
  return new Date(Date.parse(iso) + ISTANBUL_OFFSET_MS).toISOString().slice(0, 16);
}

/** `datetime-local` value (Istanbul time) -> UTC ISO; null if the value is malformed. */
export function fromIstanbulInput(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const time = Date.parse(`${value}:00${ISTANBUL_OFFSET}`);
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}
