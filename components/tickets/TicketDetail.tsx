"use client";

import { useParams, useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  Button,
  ButtonLink,
  Card,
  Dialog,
  EmptyState,
  ErrorState,
  Notice,
  Skeleton,
  Spinner,
  useToast,
} from "@/components/ui";
import {
  ApiError,
  cancelReservation,
  errorMessage,
  getCancellationQuote,
  getReservation,
  type RefundQuote,
  type Reservation,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDay, formatMoney, formatTime } from "@/lib/format";
import { useApiQuery } from "@/lib/hooks/useApiQuery";
import { useSecondsUntil } from "@/lib/hooks/useNow";
import {
  GENDER_OPTIONS,
  isHolding,
  ReservationStatusBadge,
  seatKind,
  TripHeadline,
} from "@/components/booking/reservation-ui";

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 font-mono text-sm font-semibold break-words">{children}</dd>
    </div>
  );
}

/** Deduction and refund breakdown; shared by the cancellation confirmation and the post-cancellation view. */
function RefundBreakdown({ quote }: { quote: RefundQuote }) {
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-sm">
      <dt className="text-muted">Ödenen tutar</dt>
      <dd className="text-right font-mono">{formatMoney(quote.paidAmount)}</dd>
      <dt className="text-muted">
        Kesinti (%{quote.deductionPercent})
        <span className="block text-xs">kalkışa {quote.hoursBeforeDeparture} saat kala</span>
      </dt>
      <dd className={cn("text-right font-mono", quote.deductionAmount > 0 && "text-danger")}>
        {quote.deductionAmount > 0 ? `−${formatMoney(quote.deductionAmount)}` : "Kesinti yok"}
      </dd>
      <dt className="border-t border-dashed border-line pt-1.5 font-semibold">İade edilecek</dt>
      <dd className="border-t border-dashed border-line pt-1.5 text-right font-mono text-lg font-semibold">
        {formatMoney(quote.refundAmount)}
      </dd>
    </dl>
  );
}

/**
 * Cancellation dialog. When it opens, the deduction and refund amount are fetched with
 * `GET /cancellation-quote`; no cancel request is sent until the user has seen and confirmed that amount.
 */
function CancelDialog({
  reservation,
  onClose,
  onCancelled,
}: {
  reservation: Reservation;
  onClose: () => void;
  onCancelled: (reservation: Reservation, refund: RefundQuote | null) => void;
}) {
  const toast = useToast();
  const quote = useApiQuery(`quote:${reservation.id}`, (signal) =>
    getCancellationQuote(reservation.id, signal),
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const paid = reservation.status === "Confirmed";

  const handleCancel = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const result = await cancelReservation(reservation.id);
      toast({
        title: "Rezervasyon iptal edildi",
        description: result.refund
          ? `${formatMoney(result.refund.refundAmount)} iade edilecek.`
          : undefined,
        tone: "ok",
      });
      onCancelled(result.reservation, result.refund);
    } catch (err) {
      setError(errorMessage(err));
      // The conditions may have changed (e.g. the time to departure crossed a threshold): refresh the quote.
      quote.reload();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title="Rezervasyon iptal edilsin mi?"
      description={`PNR ${reservation.pnr} · ${reservation.trip.origin.city} → ${reservation.trip.destination.city}`}
      footer={
        <>
          <Button onClick={onClose}>Vazgeç</Button>
          <Button
            variant="danger"
            loading={submitting}
            disabled={!quote.data}
            onClick={handleCancel}
          >
            {paid && quote.data
              ? `İptal et, ${formatMoney(quote.data.refundAmount)} iade al`
              : "İptal et"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3 p-4">
        {quote.error ? (
          <Notice
            tone="danger"
            title="İade tutarı hesaplanamadı"
            action={
              <Button size="sm" icon="refresh" onClick={quote.reload}>
                Yeniden dene
              </Button>
            }
          >
            {errorMessage(quote.error)}
          </Notice>
        ) : !quote.data ? (
          <p className="flex items-center gap-2 text-sm text-muted">
            <Spinner size={14} /> Kesinti ve iade tutarı hesaplanıyor…
          </p>
        ) : paid ? (
          <>
            <RefundBreakdown quote={quote.data} />
            <p className="text-xs text-muted">
              Kesinti oranı firmanın iptal kuralına ve kalkışa kalan süreye göre belirlenir. İptal
              geri alınamaz; koltuklar yeniden satışa açılır.
            </p>
          </>
        ) : (
          <p className="text-sm text-muted">
            Bu rezervasyon için ödeme alınmadı; iptal edilince koltuklar serbest bırakılır ve
            herhangi bir kesinti olmaz.
          </p>
        )}
        {error && <Notice tone="danger" title={error} />}
      </div>
    </Dialog>
  );
}

/**
 * Ticket detail: PNR, ticket numbers, passengers and cancellation.
 * When reached with `?paid=1` (after payment) a success notice is shown.
 */
export function TicketDetail() {
  const { id } = useParams<{ id: string }>();
  const justPaid = useSearchParams().get("paid") === "1";

  const query = useApiQuery(`reservation:${id}`, (signal) => getReservation(id, signal));
  const [cancelled, setCancelled] = useState<{
    reservation: Reservation;
    refund: RefundQuote | null;
  } | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);

  const reservation =
    cancelled && cancelled.reservation.id === id ? cancelled.reservation : query.data;
  const holding = reservation ? isHolding(reservation.status) : false;
  const secondsLeft = useSecondsUntil(holding ? reservation?.expiresAt : null);
  // A ticket for a departed trip cannot be cancelled; the button is not shown at all (the definitive check is in the API).
  const departed = useSecondsUntil(reservation?.trip.departureAt) === 0;

  if (query.error && !reservation) {
    const notFound = query.error instanceof ApiError && query.error.kind === "notFound";
    return notFound ? (
      <EmptyState
        icon="ticket"
        title="Rezervasyon bulunamadı"
        description="Bu rezervasyon size ait değil ya da bağlantı hatalı."
        action={
          <ButtonLink href="/tickets" variant="primary">
            Biletlerime dön
          </ButtonLink>
        }
      />
    ) : (
      <ErrorState error={query.error} onRetry={query.reload} />
    );
  }

  if (!reservation) {
    return (
      <div role="status" aria-label="Bilet yükleniyor" className="flex flex-col gap-4">
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }

  const { trip } = reservation;
  const timedOut = holding && secondsLeft === 0;
  const status = timedOut ? "Expired" : reservation.status;
  const cancellable = (status === "Confirmed" || status === "Draft" || status === "PendingPayment") && !departed;

  return (
    <div className="flex flex-col gap-5">
      {justPaid && status === "Confirmed" && (
        <Notice tone="ok" title="Ödeme alındı, biletiniz hazır">
          Bilet numaralarınız aşağıda. Bilet ayrıca iletişim e-postanıza gönderilir.
        </Notice>
      )}
      {cancelled && (
        <Notice tone="info" title="Rezervasyon iptal edildi">
          {cancelled.refund && cancelled.refund.paidAmount > 0 ? (
            <div className="mt-2 max-w-sm text-fg">
              <RefundBreakdown quote={cancelled.refund} />
            </div>
          ) : (
            "Ödeme alınmadığı için iade yok; koltuklar serbest bırakıldı."
          )}
        </Notice>
      )}
      {holding && !timedOut && (
        <Notice
          tone="warn"
          icon="clock"
          title="Bu rezervasyon henüz tamamlanmadı"
          action={
            <ButtonLink href={`/checkout/${encodeURIComponent(reservation.id)}`} variant="primary" size="sm">
              Rezervasyonu tamamla
            </ButtonLink>
          }
        >
          Koltuklar {formatTime(reservation.expiresAt!)} saatine kadar tutuluyor.
        </Notice>
      )}

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-xs tracking-widest text-muted uppercase">PNR</p>
            <p className="font-mono text-3xl leading-tight font-semibold tracking-widest">
              {reservation.pnr}
            </p>
          </div>
          <ReservationStatusBadge status={status} />
        </div>
        <TripHeadline trip={trip} className="mt-4" />
        <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-dashed border-line pt-4 sm:grid-cols-4">
          <Fact label="Kalkış">
            {formatTime(trip.departureAt)}
            <span className="block font-sans text-xs font-normal text-muted">
              {trip.origin.stationName}
            </span>
          </Fact>
          <Fact label="Varış">
            {formatTime(trip.arrivalAt)}
            <span className="block font-sans text-xs font-normal text-muted">
              {trip.destination.stationName}
            </span>
          </Fact>
          <Fact label="Toplam">{formatMoney(reservation.totalAmount)}</Fact>
          <Fact label={reservation.refundedAmount > 0 ? "İade edilen" : "Oluşturulma"}>
            {reservation.refundedAmount > 0
              ? formatMoney(reservation.refundedAmount)
              : `${formatDay(reservation.createdAt)}`}
          </Fact>
        </dl>
      </Card>

      <Card padded={false}>
        <h2 className="px-4 pt-4 font-display text-lg font-bold md:px-5">
          {status === "Confirmed" ? "Biletler" : "Koltuklar"}
        </h2>
        <ul className="mt-2 divide-y divide-line">
          {reservation.items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 md:px-5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-route font-mono font-semibold text-route-fg">
                {item.seatNumber}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {item.passenger ? (
                    `${item.passenger.firstName} ${item.passenger.lastName}`
                  ) : (
                    <span className="text-muted">Yolcu bilgisi girilmedi</span>
                  )}
                </p>
                <p className="text-xs text-muted">
                  {seatKind(item)}
                  {item.passenger &&
                    item.passenger.gender !== "Unspecified" &&
                    ` · ${GENDER_OPTIONS.find((g) => g.value === item.passenger!.gender)?.label}`}
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono text-xs text-muted">Bilet no</p>
                <p className="font-mono text-sm font-semibold">{item.ticketNumber ?? "—"}</p>
              </div>
              <p className="w-20 text-right font-mono text-sm">{formatMoney(item.price)}</p>
            </li>
          ))}
        </ul>
        {(reservation.contactEmail || reservation.contactPhone) && (
          <p className="border-t border-line px-4 py-3 text-xs text-muted md:px-5">
            İletişim: {[reservation.contactEmail, reservation.contactPhone].filter(Boolean).join(" · ")}
          </p>
        )}
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <ButtonLink href="/tickets" variant="ghost" icon="chevronLeft" className="-ml-2">
          Biletlerime dön
        </ButtonLink>
        {cancellable && (
          <Button variant="danger" onClick={() => setCancelOpen(true)}>
            Rezervasyonu iptal et
          </Button>
        )}
      </div>

      {cancelOpen && (
        <CancelDialog
          reservation={reservation}
          onClose={() => setCancelOpen(false)}
          onCancelled={(next, refund) => {
            setCancelled({ reservation: next, refund });
            setCancelOpen(false);
          }}
        />
      )}
    </div>
  );
}
