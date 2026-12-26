"use client";

import { Badge, ButtonLink, Icon, TicketCard } from "@/components/ui";
import { getReservation, type AssistantDraft, type ReservationStatus } from "@/lib/api";
import { formatDay, formatMoney, formatTime } from "@/lib/format";
import { useApiQuery } from "@/lib/hooks/useApiQuery";
import { useSecondsUntil } from "@/lib/hooks/useNow";
import { formatCountdown } from "@/components/booking/reservation-ui";

/**
 * The CONFIRMATION CARD of a draft reservation prepared by the assistant.
 *
 * The card is rendered only from structured data (`AssistantDraft`, see
 * lib/api/assistant.ts); the assistant's answer text is not parsed and
 * no action is triggered from the text. The model cannot finalize a reservation or
 * take a payment (guardrail): "Onayla" takes the user to the normal reservation flow
 * (`/checkout/{draftId}`: passenger details -> payment); the confirmation request and
 * the payment are sent there, by the user's own clicks.
 *
 * The card carries the state from when it was created; the draft of a card from
 * the conversation history may long since have been confirmed, paid, cancelled or
 * expired. So the card reads the CURRENT state of the reservation and shows the
 * "Onayla" button only if the draft is still awaiting confirmation. If the state
 * cannot be read, the card's own `expiresAt` value has to do; the checkout page also
 * derives the step from the reservation's state, so a confirmation cannot be sent twice.
 */
export function DraftReservationCard({ draft }: { draft: AssistantDraft }) {
  const { trip } = draft;
  const live = useApiQuery(`draft-status:${draft.draftId}`, (signal) =>
    getReservation(draft.draftId, signal),
  );
  const status: ReservationStatus = live.data?.status ?? "Draft";
  const secondsLeft = useSecondsUntil(live.data?.expiresAt ?? draft.expiresAt);
  const expired = status === "Expired" || (status === "Draft" && secondsLeft === 0);
  const awaiting = status === "Draft" && !expired;
  const seatNumbers = draft.seats.map((seat) => seat.seatNumber);
  const checkoutHref = `/checkout/${encodeURIComponent(draft.draftId)}`;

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
          {awaiting ? (
            <>
              <div className="flex flex-wrap gap-2">
                <ButtonLink href={checkoutHref} variant="primary" icon="check">
                  Onayla ve yolcu bilgilerine geç
                </ButtonLink>
              </div>
              <p className="flex items-start gap-1.5 text-xs text-muted">
                <Icon name="lock" size={12} className="mt-0.5 shrink-0" />
                Siz onaylamadan rezervasyon kesinleşmez. Ödemeyi asistan değil, bir sonraki adımda
                siz yaparsınız.
              </p>
            </>
          ) : status === "PendingPayment" ? (
            <>
              <p className="text-sm text-muted">
                Bu taslağı onayladınız; rezervasyon ödemenizi bekliyor.
              </p>
              <div className="flex flex-wrap gap-2">
                <ButtonLink href={checkoutHref} variant="primary" icon="card">
                  Ödemeye devam et
                </ButtonLink>
              </div>
            </>
          ) : status === "Confirmed" ? (
            <>
              <p className="text-sm text-muted">Bu taslak onaylandı ve ödendi; biletiniz kesildi.</p>
              <div className="flex flex-wrap gap-2">
                <ButtonLink
                  href={`/tickets/${encodeURIComponent(draft.draftId)}`}
                  variant="secondary"
                  icon="ticket"
                >
                  Bileti gör
                </ButtonLink>
              </div>
            </>
          ) : status === "Cancelled" ? (
            <p className="text-sm text-muted">
              Bu rezervasyon iptal edildi; koltuklar serbest bırakıldı.
            </p>
          ) : (
            <p className="text-sm text-muted">
              Bu taslağın süresi doldu; koltuklar serbest bırakıldı. Asistandan yeniden taslak
              isteyebilir ya da koltukları kendiniz seçebilirsiniz.
            </p>
          )}
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        {awaiting ? (
          <Badge tone="warn" icon="clock">
            Onayınızı bekliyor
          </Badge>
        ) : status === "PendingPayment" ? (
          <Badge tone="warn" icon="card">
            Ödeme bekliyor
          </Badge>
        ) : status === "Confirmed" ? (
          <Badge tone="ok" icon="check">
            Onaylandı
          </Badge>
        ) : status === "Cancelled" ? (
          <Badge tone="neutral">İptal edildi</Badge>
        ) : (
          <Badge tone="neutral" icon="clock">
            Süresi doldu
          </Badge>
        )}
        {awaiting && (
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
