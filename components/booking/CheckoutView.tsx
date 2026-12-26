"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Button,
  ButtonLink,
  Card,
  Dialog,
  EmptyState,
  ErrorState,
  Icon,
  Notice,
  Skeleton,
  useToast,
} from "@/components/ui";
import {
  ApiError,
  cancelReservation,
  errorMessage,
  getReservation,
  type Reservation,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { formatTime, toIsoDay } from "@/lib/format";
import { useApiQuery } from "@/lib/hooks/useApiQuery";
import { useSecondsUntil } from "@/lib/hooks/useNow";
import { tripsHref } from "@/components/trips/search-params";
import { PassengerStep } from "./PassengerStep";
import { PaymentStep } from "./PaymentStep";
import { formatCountdown, HOLD_MINUTES, isHolding, ReservationSummary } from "./reservation-ui";

const STEPS = ["Koltuk", "Yolcu", "Ödeme", "Bilet"] as const;

function Steps({ current }: { current: number }) {
  return (
    <ol aria-label="Rezervasyon adımları" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      {STEPS.map((label, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <li
            key={label}
            aria-current={active ? "step" : undefined}
            className={cn(
              "flex items-center gap-1.5",
              active ? "font-semibold text-fg" : done ? "text-route" : "text-muted",
            )}
          >
            <span
              className={cn(
                "flex size-6 items-center justify-center rounded-full font-mono text-xs",
                active ? "bg-accent text-accent-fg" : done ? "bg-route-soft text-route" : "bg-raised",
              )}
            >
              {done ? <Icon name="check" size={12} /> : index + 1}
            </span>
            {label}
            {index < STEPS.length - 1 && (
              <Icon name="chevronRight" size={14} className="ml-0.5 text-muted" />
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** Koltukların tutulduğu sürenin geri sayımı; son dakikada uyarı tonuna geçer. */
function HoldCountdown({ seconds, expiresAt }: { seconds: number | null; expiresAt: string }) {
  const urgent = seconds !== null && seconds <= 60;
  return (
    <div
      role="timer"
      aria-label="Koltukların tutulduğu kalan süre"
      className={cn(
        "flex items-center gap-3 rounded-lg border px-3 py-2.5",
        urgent ? "border-danger/50 bg-danger/12" : "border-warn/50 bg-warn-soft",
      )}
    >
      <Icon name="clock" size={18} className={urgent ? "text-danger" : "text-warn"} />
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-semibold">Koltuklarınız sizin için tutuluyor</p>
        <p className="text-xs text-muted">
          {formatTime(expiresAt)} saatine kadar ödemeyi tamamlayın; süre uzatılamaz.
        </p>
      </div>
      <span
        className={cn(
          "font-mono text-2xl leading-none font-semibold tabular-nums",
          urgent && "text-danger",
        )}
      >
        {seconds === null ? "--:--" : formatCountdown(seconds)}
      </span>
    </div>
  );
}

/**
 * Rezervasyonu tamamlama akışı: `/checkout/{rezervasyonId}`.
 *
 * Hangi adımın gösterileceğini rezervasyonun API'deki DURUMU belirler; adım
 * tarayıcıda saklanmaz. Böylece sayfa yenilenince, başka sekmede açılınca ya da
 * asistanın taslağından gelince akış doğru yerden sürer:
 *
 *   Draft          -> yolcu bilgisi   (POST /confirm)
 *   PendingPayment -> ödeme           (POST /payments, Idempotency-Key)
 *   Confirmed      -> bilet sayfası
 *   Expired / Cancelled -> süre doldu, aramaya dönüş
 */
export function CheckoutView() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuth();

  const query = useApiQuery(`reservation:${id}`, (signal) => getReservation(id, signal));
  // Onay ve ödeme yanıtları güncel rezervasyonu taşır; yeniden istemeye gerek kalmaz.
  const [override, setOverride] = useState<Reservation | null>(null);
  const [staleMessage, setStaleMessage] = useState<string | null>(null);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const fetched = query.data;
  const reservation = override && override.id === id ? override : fetched;
  const holding = reservation ? isHolding(reservation.status) : false;
  const secondsLeft = useSecondsUntil(holding ? reservation?.expiresAt : null);
  const timedOut = holding && secondsLeft === 0;

  // Süre tarayıcıda doldu: sunucudaki kesin durumu bir kez sor (Expired'a çevrilmiş olabilir).
  const { reload } = query;
  const askedAfterTimeout = useRef(false);
  useEffect(() => {
    if (timedOut && !askedAfterTimeout.current) {
      askedAfterTimeout.current = true;
      reload();
    }
  }, [timedOut, reload]);

  // Sunucudan gelen daha yeni bir yanıt yerel kopyanın önüne geçer.
  const refresh = () => {
    setOverride(null);
    reload();
  };

  if (query.error && !reservation) {
    const notFound = query.error instanceof ApiError && query.error.kind === "notFound";
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-10">
        {notFound ? (
          <EmptyState
            icon="ticket"
            title="Rezervasyon bulunamadı"
            description="Bu rezervasyon size ait değil ya da bağlantı hatalı."
            action={
              <ButtonLink href="/" variant="primary" icon="search">
                Sefer ara
              </ButtonLink>
            }
          />
        ) : (
          <ErrorState error={query.error} onRetry={reload} />
        )}
      </div>
    );
  }

  if (!reservation) {
    return (
      <div role="status" aria-label="Rezervasyon yükleniyor" className="mx-auto w-full max-w-5xl px-4 py-8">
        <Skeleton className="h-6 w-64" />
        <Skeleton className="mt-4 h-14 w-full" />
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_20rem]">
          <Skeleton className="h-96 w-full" />
          <Skeleton className="h-56 w-full" />
        </div>
      </div>
    );
  }

  const { trip } = reservation;
  const tripHref = `/trips/${encodeURIComponent(trip.id)}`;
  const searchHref = tripsHref({
    origin: trip.origin.city,
    destination: trip.destination.city,
    date: toIsoDay(new Date(trip.departureAt)),
  });

  const handleCancel = async () => {
    setCancelling(true);
    try {
      await cancelReservation(reservation.id);
      toast({ title: "Rezervasyondan vazgeçildi", description: "Koltuklar serbest bırakıldı." });
      router.replace(tripHref);
    } catch (err) {
      toast({ title: "Vazgeçilemedi", description: errorMessage(err), tone: "danger" });
      setConfirmingCancel(false);
      refresh();
    } finally {
      setCancelling(false);
    }
  };

  const handleStale = (message: string) => {
    setStaleMessage(message);
    refresh();
  };

  // --- Koltukları artık tutmayan durumlar -------------------------------------------------

  if (reservation.status === "Confirmed") {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
        <Steps current={3} />
        <EmptyState
          icon="check"
          title="Ödeme alındı, biletiniz hazır"
          description={
            <>
              PNR kodunuz <span className="font-mono font-semibold text-fg">{reservation.pnr}</span>.
              Bilet numaralarınızı bilet sayfasında görebilirsiniz.
            </>
          }
          action={
            <ButtonLink href={`/tickets/${encodeURIComponent(reservation.id)}`} variant="primary" icon="ticket">
              Bileti görüntüle
            </ButtonLink>
          }
        />
      </div>
    );
  }

  if (!holding || timedOut) {
    const cancelled = reservation.status === "Cancelled";
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
        <EmptyState
          icon="clock"
          tone="danger"
          title={cancelled ? "Bu rezervasyon iptal edilmiş" : "Koltuk tutma süresi doldu"}
          description={
            cancelled ? (
              "Koltuklar serbest bırakıldı. Yeniden koltuk seçerek yeni bir rezervasyon başlatabilirsiniz."
            ) : (
              <>
                Koltuklar {HOLD_MINUTES} dakika tutulur; süre içinde ödeme tamamlanmadığı için
                koltuklarınız serbest bırakıldı ve <strong>ödeme alınmadı</strong>. Aynı sefer için
                yeniden koltuk seçebilirsiniz.
              </>
            )
          }
          action={
            <>
              <ButtonLink href={tripHref} variant="primary" icon="bus">
                Yeniden koltuk seç
              </ButtonLink>
              <ButtonLink href={searchHref} variant="secondary" icon="search">
                Aramaya dön
              </ButtonLink>
            </>
          }
        />
        {staleMessage && <Notice tone="info" title={staleMessage} />}
      </div>
    );
  }

  // --- Etkin adım: yolcu bilgisi ya da ödeme ----------------------------------------------

  const step = reservation.status === "Draft" ? 1 : 2;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Steps current={step} />
        <p className="font-mono text-xs tracking-widest text-muted uppercase">
          PNR <span className="text-fg">{reservation.pnr}</span>
          {reservation.source === "Assistant" && " · asistan taslağı"}
        </p>
      </div>

      <HoldCountdown seconds={secondsLeft} expiresAt={reservation.expiresAt!} />

      {staleMessage && (
        <Notice tone="info" title="Rezervasyon güncellendi">
          {staleMessage}
        </Notice>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
        <Card>
          {step === 1 ? (
            <PassengerStep
              reservation={reservation}
              user={user}
              onConfirmed={(next) => {
                setStaleMessage(null);
                setOverride(next);
              }}
              onStale={handleStale}
            />
          ) : (
            <PaymentStep
              reservation={reservation}
              defaultCardHolder={user?.fullName ?? ""}
              onPaid={(next) => {
                setOverride(next);
                toast({ title: "Ödeme alındı", description: `PNR ${next.pnr}`, tone: "ok" });
                router.replace(`/tickets/${encodeURIComponent(next.id)}?paid=1`);
              }}
              onStale={handleStale}
            />
          )}
        </Card>

        <Card className="lg:sticky lg:top-20">
          <ReservationSummary reservation={reservation} />
          <Button
            variant="ghost"
            size="sm"
            className="mt-4 w-full text-muted"
            onClick={() => setConfirmingCancel(true)}
          >
            Vazgeç ve koltukları bırak
          </Button>
        </Card>
      </div>

      <Dialog
        open={confirmingCancel}
        onClose={() => setConfirmingCancel(false)}
        title="Rezervasyondan vazgeçilsin mi?"
        description="Koltuklar hemen serbest bırakılır; ödeme alınmadı."
        footer={
          <>
            <Button onClick={() => setConfirmingCancel(false)}>Devam et</Button>
            <Button variant="danger" loading={cancelling} onClick={handleCancel}>
              Vazgeç
            </Button>
          </>
        }
      >
        <p className="p-4 text-sm text-muted">
          {reservation.items.length > 1 ? "Koltuklar" : "Koltuk"}{" "}
          <span className="font-mono text-fg">
            {reservation.items.map((item) => item.seatNumber).join(", ")}
          </span>{" "}
          yeniden satışa açılacak.
        </p>
      </Dialog>
    </div>
  );
}
