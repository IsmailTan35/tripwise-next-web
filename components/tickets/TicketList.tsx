"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ButtonLink,
  EmptyState,
  ErrorState,
  Pagination,
  Segmented,
  SkeletonList,
  TicketCard,
} from "@/components/ui";
import { listReservations, type Reservation, type ReservationStatus } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { useApiQuery } from "@/lib/hooks/useApiQuery";
import { useSecondsUntil } from "@/lib/hooks/useNow";
import {
  formatCountdown,
  isHolding,
  ReservationStatusBadge,
  TripHeadline,
} from "@/components/booking/reservation-ui";

const PAGE_SIZE = 5;

type Filter = "all" | ReservationStatus;

const FILTERS: ReadonlyArray<{ value: Filter; label: string }> = [
  { value: "all", label: "Tümü" },
  { value: "Confirmed", label: "Onaylı" },
  { value: "PendingPayment", label: "Ödeme bekleyen" },
  { value: "Cancelled", label: "İptal" },
  { value: "Expired", label: "Süresi dolan" },
];

function parseFilter(value: string | null): Filter {
  return FILTERS.some((f) => f.value === value) ? (value as Filter) : "all";
}

function ReservationCard({ reservation }: { reservation: Reservation }) {
  const holding = isHolding(reservation.status);
  const secondsLeft = useSecondsUntil(holding ? reservation.expiresAt : null);
  // A hold that has expired in the browser but has not been set to Expired on the server yet: it cannot be resumed.
  const resumable = holding && secondsLeft !== 0;
  const seats = reservation.items.map((item) => item.seatNumber).join(", ");

  return (
    <TicketCard
      stubClassName="flex items-center justify-between gap-4 sm:w-52 sm:flex-col sm:justify-center sm:text-center"
      stub={
        <>
          <div>
            <p className="font-mono text-xl leading-none font-semibold">
              {formatMoney(reservation.totalAmount)}
            </p>
            <p className="mt-1 text-xs text-muted">
              {reservation.items.length} koltuk
              {reservation.refundedAmount > 0 &&
                ` · ${formatMoney(reservation.refundedAmount)} iade`}
            </p>
          </div>
          {resumable ? (
            <ButtonLink href={`/checkout/${encodeURIComponent(reservation.id)}`} variant="primary">
              Devam et{secondsLeft !== null && ` · ${formatCountdown(secondsLeft)}`}
            </ButtonLink>
          ) : (
            <ButtonLink href={`/tickets/${encodeURIComponent(reservation.id)}`}>
              Ayrıntı
            </ButtonLink>
          )}
        </>
      }
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <ReservationStatusBadge status={holding && !resumable ? "Expired" : reservation.status} />
        <span className="font-mono text-xs tracking-widest text-muted uppercase">
          PNR <span className="text-fg">{reservation.pnr}</span>
        </span>
      </div>
      <TripHeadline trip={reservation.trip} />
      <p className="mt-2 text-xs text-muted">
        {reservation.items.length > 1 ? "Koltuklar" : "Koltuk"}{" "}
        <span className="font-mono text-fg">{seats}</span>
        {reservation.source === "Assistant" && " · asistanla oluşturuldu"}
      </p>
    </TicketCard>
  );
}

/**
 * My tickets: the signed-in user's reservations (`GET /api/reservations`),
 * paged and filterable by status. The page and the filter live in the URL.
 */
export function TicketList() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const filter = parseFilter(searchParams.get("status"));
  const page = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);

  const go = (next: { filter?: Filter; page?: number }) => {
    const params = new URLSearchParams();
    const nextFilter = next.filter ?? filter;
    const nextPage = next.page ?? 1;
    if (nextFilter !== "all") params.set("status", nextFilter);
    if (nextPage > 1) params.set("page", String(nextPage));
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const query = useApiQuery(`reservations:${filter}:${page}`, (signal) =>
    listReservations(
      { status: filter === "all" ? undefined : filter, page, pageSize: PAGE_SIZE },
      signal,
    ),
  );

  return (
    <div className="flex flex-col gap-4">
      <Segmented label="Duruma göre süz" value={filter} onChange={(value) => go({ filter: value })} options={FILTERS} />

      {query.error ? (
        <ErrorState error={query.error} onRetry={query.reload} />
      ) : !query.data ? (
        <SkeletonList count={3} label="Biletler yükleniyor" />
      ) : query.data.items.length === 0 ? (
        <EmptyState
          icon="ticket"
          title={filter === "all" ? "Henüz biletiniz yok" : "Bu durumda rezervasyon yok"}
          description={
            filter === "all"
              ? "Bir sefer seçip koltuk ayırdığınızda rezervasyonunuz burada görünür."
              : "Başka bir durum seçin ya da tüm rezervasyonlara dönün."
          }
          action={
            <ButtonLink href="/" variant="primary" icon="search">
              Sefer ara
            </ButtonLink>
          }
        />
      ) : (
        <>
          <ul className="flex flex-col gap-3">
            {query.data.items.map((reservation) => (
              <li key={reservation.id}>
                <ReservationCard reservation={reservation} />
              </li>
            ))}
          </ul>
          <Pagination
            page={query.data.page}
            pageSize={query.data.pageSize}
            totalCount={query.data.totalCount}
            onPageChange={(next) => go({ page: next })}
          />
        </>
      )}
    </div>
  );
}
