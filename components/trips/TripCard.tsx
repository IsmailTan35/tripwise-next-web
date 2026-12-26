import { Badge, ButtonLink, TicketCard } from "@/components/ui";
import type { TripSummary } from "@/lib/api";
import { formatDuration, formatMoney, formatTime } from "@/lib/format";

/** Departure — duration — arrival strip. Shared by the result card and the trip detail. */
export function TripTimeline({ trip }: { trip: TripSummary }) {
  return (
    <div className="grid grid-cols-[auto_1fr_auto] items-center gap-3">
      <div>
        <p className="font-mono text-2xl leading-none font-semibold">
          <time dateTime={trip.departureAt}>{formatTime(trip.departureAt)}</time>
        </p>
        <p className="mt-1.5 text-sm font-semibold">{trip.origin.city}</p>
        <p className="text-xs text-muted">{trip.origin.stationName}</p>
      </div>
      <div className="flex flex-col items-center gap-1 self-start pt-1.5">
        <div className="flex w-full items-center gap-1 text-route" aria-hidden="true">
          <span className="size-2 rounded-full border-2 border-current" />
          <span className="h-0 flex-1 border-t-2 border-dotted border-current" />
          <span className="size-2 rounded-full bg-current" />
        </div>
        <p className="font-mono text-xs text-muted">{formatDuration(trip.durationMinutes)}</p>
      </div>
      <div className="text-right">
        <p className="font-mono text-2xl leading-none font-semibold">
          <time dateTime={trip.arrivalAt}>{formatTime(trip.arrivalAt)}</time>
        </p>
        <p className="mt-1.5 text-sm font-semibold">{trip.destination.city}</p>
        <p className="text-xs text-muted">{trip.destination.stationName}</p>
      </div>
    </div>
  );
}

/** Number of available seats; switches to the warning tone as it gets low. */
export function SeatsLeftBadge({ count }: { count: number }) {
  if (count === 0) return <Badge tone="danger">Dolu</Badge>;
  if (count <= 5) return <Badge tone="warn">Son {count} koltuk</Badge>;
  return <Badge tone="ok">{count} boş koltuk</Badge>;
}

/** A single trip in the search results: the journey in the ticket body, price and action in the stub. */
export function TripCard({ trip }: { trip: TripSummary }) {
  const full = trip.availableSeats === 0;
  return (
    <TicketCard
      stubClassName="flex items-center justify-between gap-4 sm:w-48 sm:flex-col sm:justify-center sm:text-center"
      stub={
        <>
          <div>
            <p className="font-mono text-2xl leading-none font-semibold">
              {formatMoney(trip.price)}
            </p>
            <p className="mt-1 text-xs text-muted">kişi başı</p>
          </div>
          {full ? (
            <span className="text-sm font-semibold text-muted">Koltuk kalmadı</span>
          ) : (
            <ButtonLink href={`/trips/${encodeURIComponent(trip.id)}`} variant="primary">
              Koltuk seç
            </ButtonLink>
          )}
        </>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h3 className="font-display text-base font-bold">{trip.company.name}</h3>
        <Badge tone="route">{trip.busLayout}</Badge>
        <SeatsLeftBadge count={trip.availableSeats} />
      </div>
      <TripTimeline trip={trip} />
      {trip.amenities.length > 0 && (
        <p className="mt-4 text-xs text-muted">{trip.amenities.join(" · ")}</p>
      )}
    </TicketCard>
  );
}
