import type { ReactNode } from "react";
import { Badge, Icon, TicketCard } from "@/components/ui";
import type { ReservationDraft } from "@/lib/api";
import { formatDay, formatMoney, formatTime } from "@/lib/format";

/**
 * Asistanın hazırladığı taslak rezervasyonun onay kartı. Model rezervasyonu
 * kesinleştiremez (guardrail): kesinleştirme yalnızca kullanıcının bu
 * karttaki düğmeyle çağırdığı ayrı uç noktadan geçer.
 *
 * Görsel taslaktır; düğmeler `actions` ile dışarıdan verilir. Dalga 3'te
 * confirmDraft() çağrısı ve geri sayım buraya bağlanacak.
 */
export function DraftReservationCard({
  draft,
  actions,
}: {
  draft: ReservationDraft;
  actions?: ReactNode;
}) {
  const { trip } = draft;
  return (
    <TicketCard
      orientation="stacked"
      className="w-full max-w-md"
      stubClassName="flex flex-col gap-3"
      stub={
        <>
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-semibold">Toplam</span>
            <span className="font-mono text-xl font-semibold">{formatMoney(draft.totalPrice)}</span>
          </div>
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
          <p className="flex items-center gap-1.5 text-xs text-muted">
            <Icon name="lock" size={12} />
            Siz onaylamadan rezervasyon kesinleşmez ve ödeme alınmaz.
          </p>
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="warn" icon="clock">
          Onayınızı bekliyor
        </Badge>
        <span className="font-mono text-xs text-muted">
          koltuklar {formatTime(draft.expiresAt)}&apos;e kadar tutuluyor
        </span>
      </div>
      <p className="mt-3 flex flex-wrap items-center gap-x-2 font-display text-lg font-bold">
        {trip.origin.city}
        <Icon name="arrowRight" size={16} className="text-accent" />
        {trip.destination.city}
      </p>
      <p className="mt-0.5 text-sm text-muted">
        {trip.company.name} · {formatDay(trip.departureAt)}
      </p>
      <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
        <div>
          <dt className="text-xs text-muted">Kalkış</dt>
          <dd className="font-mono font-semibold">{formatTime(trip.departureAt)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Varış</dt>
          <dd className="font-mono font-semibold">{formatTime(trip.arrivalAt)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">{draft.seatNumbers.length > 1 ? "Koltuklar" : "Koltuk"}</dt>
          <dd className="font-mono font-semibold">{draft.seatNumbers.join(", ")}</dd>
        </div>
      </dl>
    </TicketCard>
  );
}
