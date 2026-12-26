"use client";

import { useParams } from "next/navigation";
import { useState } from "react";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  ErrorState,
  Skeleton,
  useToast,
} from "@/components/ui";
import { ApiError, getTrip, listTripSeats } from "@/lib/api";
import { formatDay, formatMoney, toIsoDay } from "@/lib/format";
import { useApiQuery } from "@/lib/hooks/useApiQuery";
import { tripsHref } from "./search-params";
import { SeatMap } from "./SeatMap";
import { SeatsLeftBadge, TripTimeline } from "./TripCard";

const MAX_SEATS = 5;

/**
 * Sefer ayrıntısı ve koltuk seçimi. Dalga 0'da seçim yalnızca yereldir;
 * "rezervasyona devam" adımı (koltuk tutma, yolcu bilgisi, ödeme) dalga 3'te
 * `web-booking` oturumunda bu görünümün üzerine yazılacak.
 */
export function TripDetailView() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const [selected, setSelected] = useState<number[]>([]);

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
  const chosen = seats.data.filter((seat) => selected.includes(seat.number));
  const total = chosen.reduce((sum, seat) => sum + seat.price, 0);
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
        {data.amenities.length > 0 && (
          <p className="mt-4 text-xs text-muted">{data.amenities.join(" · ")}</p>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
        <Card className="overflow-x-auto">
          <h2 className="mb-1 font-display text-lg font-bold">Koltuk seçin</h2>
          <p className="mb-5 text-sm text-muted">
            En çok {MAX_SEATS} koltuk seçebilirsiniz. Tekli koltuklar ve cam kenarları haritada
            işaretlidir.
          </p>
          <SeatMap
            seats={seats.data}
            layout={data.busLayout}
            selected={selected}
            onSelectedChange={setSelected}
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
          <Button variant="primary" size="lg" disabled className="mt-4 w-full">
            Rezervasyona devam et
          </Button>
          <p className="mt-2 text-center text-xs text-muted">
            Rezervasyon ve ödeme adımı yakında eklenecek.
          </p>
        </Card>
      </div>
    </div>
  );
}
