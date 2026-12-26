"use client";

import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  ErrorState,
  Notice,
  Skeleton,
  useToast,
} from "@/components/ui";
import {
  ApiError,
  createReservation,
  errorMessage,
  getTrip,
  listTripSeats,
  RESERVATION_ERROR,
  type TripStatus,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDay, formatMoney, formatTime, toIsoDay } from "@/lib/format";
import { useApiQuery } from "@/lib/hooks/useApiQuery";
import {
  HOLD_MINUTES,
  MAX_SEATS_PER_RESERVATION as MAX_SEATS,
} from "@/components/booking/reservation-ui";
import { tripsHref } from "./search-params";
import { SeatMap } from "./SeatMap";
import { SeatsLeftBadge, TripTimeline } from "./TripCard";

const SEATS_PARAM = "seats";

/** Explanations for trip statuses that are closed for sale; "Scheduled" is open for sale. */
const CLOSED_STATUS: Partial<Record<TripStatus, string>> = {
  Departed: "Bu sefer kalkmış; koltuk seçimi kapalı.",
  Completed: "Bu sefer tamamlanmış; koltuk seçimi kapalı.",
  Cancelled: "Bu sefer iptal edilmiş; koltuk seçimi kapalı.",
};

/** "?seats=3,4" -> [3, 4]; malformed and duplicate values are dropped, the limit is applied. */
function parseSeats(value: string | null): number[] {
  const numbers = (value ?? "")
    .split(",")
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0);
  return [...new Set(numbers)].sort((a, b) => a - b).slice(0, MAX_SEATS);
}

/**
 * Trip detail and seat selection. The trip and the seats come from the API
 * (`GET /api/trips/{id}`, `/seats`). The selection lives in the URL (`?seats=3,4`): it
 * survives a page reload and a round trip to the login page.
 *
 * "Rezervasyona devam et" calls `POST /api/reservations`: a draft is created,
 * the seats are held for 10 minutes and the flow continues on the `/checkout/{id}` page.
 * If a seat was taken by someone else in the meantime (409), the map is refreshed and
 * the user is told which seat is gone.
 */
export function TripDetailView() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const toast = useToast();
  const { status: authStatus } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  // After a 409: the attempted seats and the server's message; once the map is refreshed, which one is gone is computed.
  const [conflict, setConflict] = useState<{ attempted: number[]; message: string } | null>(null);

  const selected = parseSeats(searchParams.get(SEATS_PARAM));
  const hrefWith = (numbers: number[]) =>
    numbers.length ? `${pathname}?${SEATS_PARAM}=${numbers.join(",")}` : pathname;
  const setSelected = (numbers: number[]) => router.replace(hrefWith(numbers), { scroll: false });

  const trip = useApiQuery(`trip:${id}`, (signal) => getTrip(id, signal));
  const seats = useApiQuery(`seats:${id}`, (signal) => listTripSeats(id, signal));

  const error = trip.error ?? seats.error;
  if (error) {
    const notFound = error instanceof ApiError && error.kind === "notFound";
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-10">
        {notFound ? (
          <EmptyState
            icon="bus"
            title="Sefer bulunamadı"
            description="Bu sefer kaldırılmış ya da bağlantı hatalı olabilir."
            action={
              <ButtonLink href="/" variant="primary" icon="search">
                Yeni arama yap
              </ButtonLink>
            }
          />
        ) : (
          <ErrorState
            error={error}
            onRetry={() => {
              trip.reload();
              seats.reload();
            }}
          />
        )}
      </div>
    );
  }

  if (!trip.data || !seats.data) {
    return (
      <div role="status" aria-label="Sefer yükleniyor" className="mx-auto w-full max-w-6xl px-4 py-8">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="mt-4 h-36 w-full" />
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_20rem]">
          <Skeleton className="h-96 w-full" />
          <Skeleton className="h-56 w-full" />
        </div>
      </div>
    );
  }

  const data = trip.data;
  const closedReason = CLOSED_STATUS[data.status];
  // Of the selection in the URL only the seats that are still available count (someone else may have taken one).
  const chosen = seats.data.filter(
    (seat) => selected.includes(seat.number) && seat.status === "Available",
  );
  const chosenNumbers = chosen.map((seat) => seat.number);
  const total = chosen.reduce((sum, seat) => sum + seat.price, 0);
  // The first and last stops are already in the strip above; only the intermediate stops are listed.
  const midStops = data.stops.slice(1, -1);

  const handleContinue = async () => {
    if (authStatus !== "authenticated") {
      // A reservation requires sign-in; the selection is in the URL, so it is kept on return.
      router.push(`/login?next=${encodeURIComponent(hrefWith(chosenNumbers))}`);
      return;
    }
    setSubmitting(true);
    setConflict(null);
    try {
      const reservation = await createReservation({ tripId: data.id, seatNumbers: chosenNumbers });
      router.push(`/checkout/${encodeURIComponent(reservation.id)}`);
      // The button stays in the "loading" state during the redirect, so a second click does not create a second draft.
      return;
    } catch (err) {
      const code = err instanceof ApiError ? err.code : undefined;
      if (code === RESERVATION_ERROR.seatsUnavailable || code === RESERVATION_ERROR.seatsBusy) {
        // The seat was just taken: refresh the map; the seats that are gone are named below.
        setConflict({ attempted: chosenNumbers, message: errorMessage(err) });
        seats.reload();
        trip.reload();
      } else {
        toast({ title: "Rezervasyon başlatılamadı", description: errorMessage(err), tone: "danger" });
        if (err instanceof ApiError && err.kind === "conflict") seats.reload();
      }
    }
    setSubmitting(false);
  };

  // The just-attempted seats that are no longer available in the refreshed map.
  const lostSeats =
    conflict && !seats.loading
      ? conflict.attempted.filter(
          (number) => seats.data?.find((seat) => seat.number === number)?.status !== "Available",
        )
      : [];
  const backHref = tripsHref({
    origin: data.origin.city,
    destination: data.destination.city,
    date: toIsoDay(new Date(data.departureAt)),
  });

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8">
      <div>
        <ButtonLink href={backHref} variant="ghost" size="sm" icon="chevronLeft" className="-ml-2">
          Sefer listesine dön
        </ButtonLink>
      </div>

      <Card>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <h1 className="font-display text-xl font-bold tracking-tight">{data.company.name}</h1>
          <Badge tone="route">{data.busLayout}</Badge>
          <SeatsLeftBadge count={data.availableSeats} />
          <span className="ml-auto font-mono text-xs tracking-widest text-route uppercase">
            {formatDay(data.departureAt)}
          </span>
        </div>
        <TripTimeline trip={data} />
        {midStops.length > 0 && (
          <p className="mt-4 text-xs text-muted">
            <span className="font-semibold text-fg">Ara duraklar:</span>{" "}
            {midStops
              .map((stop) => `${stop.city} (${stop.stationName}) ${formatTime(stop.arrivalAt)}`)
              .join(" · ")}
          </p>
        )}
        {data.amenities.length > 0 && (
          <p className="mt-4 text-xs text-muted">{data.amenities.join(" · ")}</p>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
        <Card className="overflow-x-auto">
          <div className="mb-1 flex items-center gap-2">
            <h2 className="font-display text-lg font-bold">Koltuk seçin</h2>
            <Button
              variant="ghost"
              size="sm"
              icon="refresh"
              className="ml-auto"
              loading={seats.loading}
              onClick={seats.reload}
            >
              Koltukları yenile
            </Button>
          </div>
          <p className="mb-5 text-sm text-muted">
            {closedReason ??
              `En çok ${MAX_SEATS} koltuk seçebilirsiniz. Tekli koltuklar ve cam kenarları haritada işaretlidir.`}
          </p>
          {conflict && (
            <Notice
              tone="warn"
              className="mb-5"
              title={
                seats.loading
                  ? "Koltuk haritası yenileniyor…"
                  : lostSeats.length > 0
                    ? `${lostSeats.join(", ")} numaralı ${lostSeats.length > 1 ? "koltuklar" : "koltuk"} az önce başkası tarafından alındı`
                    : "Seçtiğiniz koltuklar şu anda başka bir işlemde"
              }
              action={
                <Button size="sm" onClick={() => setConflict(null)}>
                  Tamam
                </Button>
              }
            >
              {seats.loading
                ? conflict.message
                : lostSeats.length > 0
                  ? "Rezervasyon oluşturulmadı. Harita yenilendi; lütfen başka koltuk seçip yeniden deneyin."
                  : `${conflict.message} Harita yenilendi; yeniden deneyebilirsiniz.`}
            </Notice>
          )}
          <SeatMap
            seats={seats.data}
            layout={data.busLayout}
            selected={chosenNumbers}
            onSelectedChange={setSelected}
            readOnly={!!closedReason}
            maxSelectable={MAX_SEATS}
            onLimitReached={() =>
              toast({
                title: `En çok ${MAX_SEATS} koltuk seçilebilir`,
                description: "Başka bir koltuk için önce seçimlerden birini kaldırın.",
              })
            }
          />
        </Card>

        <Card className="lg:sticky lg:top-20">
          <h2 className="font-display text-lg font-bold">Seçiminiz</h2>
          {chosen.length === 0 ? (
            <p className="mt-2 text-sm text-muted">Henüz koltuk seçmediniz.</p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2 text-sm">
              {chosen.map((seat) => (
                <li key={seat.seatId} className="flex items-center gap-2">
                  <span className="flex size-8 items-center justify-center rounded-md bg-route font-mono text-sm font-semibold text-route-fg">
                    {seat.number}
                  </span>
                  <span className="text-muted">
                    {seat.isSingle ? "Tekli" : seat.isWindow ? "Cam kenarı" : "Koridor yanı"}
                  </span>
                  <span className="ml-auto font-mono">{formatMoney(seat.price)}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex items-baseline justify-between border-t border-dashed border-line pt-4">
            <span className="text-sm font-semibold">Toplam</span>
            <span className="font-mono text-xl font-semibold">{formatMoney(total)}</span>
          </div>
          <Button
            variant="primary"
            size="lg"
            className="mt-4 w-full"
            disabled={chosen.length === 0 || !!closedReason || authStatus === "loading"}
            loading={submitting}
            onClick={handleContinue}
          >
            {authStatus === "anonymous" ? "Giriş yapıp devam et" : "Rezervasyona devam et"}
          </Button>
          <p className="mt-2 text-center text-xs text-muted">
            Devam edince koltuklar {HOLD_MINUTES} dakika sizin için tutulur.
          </p>
        </Card>
      </div>

    </div>
  );
}
