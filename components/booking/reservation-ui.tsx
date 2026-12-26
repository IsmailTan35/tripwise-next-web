import { Badge, Icon, type BadgeTone, type IconName } from "@/components/ui";
import type { Gender, Reservation, ReservationItem, ReservationStatus } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDay, formatMoney, formatTime } from "@/lib/format";

/** Reservation business rules; the definitive check is in the API. */
export const HOLD_MINUTES = 10;
export const MAX_SEATS_PER_RESERVATION = 5;

export const RESERVATION_STATUS: Record<
  ReservationStatus,
  { label: string; tone: BadgeTone; icon: IconName }
> = {
  Draft: { label: "Taslak", tone: "warn", icon: "clock" },
  PendingPayment: { label: "Ödeme bekliyor", tone: "warn", icon: "card" },
  Confirmed: { label: "Onaylandı", tone: "ok", icon: "check" },
  Cancelled: { label: "İptal edildi", tone: "danger", icon: "close" },
  Expired: { label: "Süresi doldu", tone: "neutral", icon: "clock" },
};

export const GENDER_OPTIONS: ReadonlyArray<{ value: Gender; label: string }> = [
  { value: "Unspecified", label: "Belirtmek istemiyorum" },
  { value: "Female", label: "Kadın" },
  { value: "Male", label: "Erkek" },
];

export function ReservationStatusBadge({ status }: { status: ReservationStatus }) {
  const info = RESERVATION_STATUS[status];
  return (
    <Badge tone={info.tone} icon={info.icon}>
      {info.label}
    </Badge>
  );
}

/** States that still hold the seats (the hold is running). */
export function isHolding(status: ReservationStatus): boolean {
  return status === "Draft" || status === "PendingPayment";
}

export function seatKind(item: Pick<ReservationItem, "isSingle" | "isWindow">): string {
  return item.isSingle ? "Tekli" : item.isWindow ? "Cam kenarı" : "Koridor yanı";
}

/** 125 -> "02:05" */
export function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** The "İzmir -> Ankara" heading, the company and the departure day/time. */
export function TripHeadline({
  trip,
  className,
}: {
  trip: Reservation["trip"];
  className?: string;
}) {
  return (
    <div className={className}>
      <p className="flex flex-wrap items-center gap-x-2 font-display text-lg font-bold">
        {trip.origin.city}
        <Icon name="arrowRight" size={16} className="text-accent" />
        {trip.destination.city}
      </p>
      <p className="mt-0.5 text-sm text-muted">
        {trip.company.name} · {formatDay(trip.departureAt)} ·{" "}
        <span className="font-mono">
          {formatTime(trip.departureAt)}–{formatTime(trip.arrivalAt)}
        </span>
      </p>
    </div>
  );
}

/** Seat lines and the total; shared by the side column of the checkout steps and the ticket detail. */
export function ReservationSummary({
  reservation,
  className,
}: {
  reservation: Reservation;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <TripHeadline trip={reservation.trip} />
      <p className="text-xs text-muted">
        {reservation.trip.origin.stationName} → {reservation.trip.destination.stationName}
      </p>
      <ul className="flex flex-col gap-2 border-t border-dashed border-line pt-3 text-sm">
        {reservation.items.map((item) => (
          <li key={item.id} className="flex items-center gap-2">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-route font-mono text-sm font-semibold text-route-fg">
              {item.seatNumber}
            </span>
            <span className="min-w-0 flex-1 truncate">
              {item.passenger ? (
                `${item.passenger.firstName} ${item.passenger.lastName}`
              ) : (
                <span className="text-muted">{seatKind(item)}</span>
              )}
            </span>
            <span className="font-mono">{formatMoney(item.price)}</span>
          </li>
        ))}
      </ul>
      <div className="flex items-baseline justify-between border-t border-dashed border-line pt-3">
        <span className="text-sm font-semibold">Toplam</span>
        <span className="font-mono text-xl font-semibold">
          {formatMoney(reservation.totalAmount)}
        </span>
      </div>
    </div>
  );
}
