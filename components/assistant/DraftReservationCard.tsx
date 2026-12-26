"use client";

import { Badge, ButtonLink, Icon, TicketCard } from "@/components/ui";
import type { AssistantDraft } from "@/lib/api";
import { formatDay, formatMoney, formatTime } from "@/lib/format";
import { useSecondsUntil } from "@/lib/hooks/useNow";
import { formatCountdown } from "@/components/booking/reservation-ui";

/**
 * Asistanın hazırladığı taslak rezervasyonun ONAY KARTI.
 *
 * Kart yalnızca yapılandırılmış veriden (`AssistantDraft`, bkz.
 * lib/api/assistant.ts) çizilir; asistanın cevap metni ayrıştırılmaz ve
 * metinden hiçbir eylem tetiklenmez. Model rezervasyonu kesinleştiremez ve
 * ödeme alamaz (guardrail): "Onayla" kullanıcıyı normal rezervasyon akışına
 * (`/checkout/{draftId}`: yolcu bilgisi -> ödeme) götürür; onay isteği ve
 * ödeme orada, kullanıcının kendi tıklamalarıyla gider.
 */
export function DraftReservationCard({ draft }: { draft: AssistantDraft }) {
  const { trip } = draft;
  const secondsLeft = useSecondsUntil(draft.expiresAt);
  const expired = secondsLeft === 0;
  const seatNumbers = draft.seats.map((seat) => seat.seatNumber);

  return (
    <TicketCard
      orientation="stacked"
      className="w-full max-w-md"
      stubClassName="flex flex-col gap-3"
      stub={
        <>
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-semibold">Toplam</span>
            <span className="font-mono text-xl font-semibold">{formatMoney(draft.totalAmount)}</span>
          </div>
          {expired ? (
            <p className="text-sm text-muted">
              Bu taslağın süresi doldu; koltuklar serbest bırakıldı. Asistandan yeniden taslak
              isteyebilir ya da koltukları kendiniz seçebilirsiniz.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              <ButtonLink
                href={`/checkout/${encodeURIComponent(draft.draftId)}`}
                variant="primary"
                icon="check"
              >
                Onayla ve yolcu bilgilerine geç
              </ButtonLink>
            </div>
          )}
          <p className="flex items-start gap-1.5 text-xs text-muted">
            <Icon name="lock" size={12} className="mt-0.5 shrink-0" />
            Siz onaylamadan rezervasyon kesinleşmez. Ödemeyi asistan değil, bir sonraki adımda siz
            yaparsınız.
          </p>
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        {expired ? (
          <Badge tone="neutral" icon="clock">
            Süresi doldu
          </Badge>
        ) : (
          <Badge tone="warn" icon="clock">
            Onayınızı bekliyor
          </Badge>
        )}
        {!expired && (
          <span role="timer" className="font-mono text-xs text-muted">
            koltuklar {secondsLeft === null ? formatTime(draft.expiresAt) : formatCountdown(secondsLeft)}{" "}
            {secondsLeft === null ? "saatine kadar" : "daha"} tutuluyor
          </span>
        )}
        {draft.pnr && (
          <span className="ml-auto font-mono text-xs tracking-widest text-muted uppercase">
            PNR {draft.pnr}
          </span>
        )}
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
          <dt className="text-xs text-muted">{seatNumbers.length > 1 ? "Koltuklar" : "Koltuk"}</dt>
          <dd className="font-mono font-semibold">{seatNumbers.join(", ")}</dd>
        </div>
      </dl>
    </TicketCard>
  );
}
