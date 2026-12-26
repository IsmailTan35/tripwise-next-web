"use client";

import { useState } from "react";
import {
  EmptyState,
  ErrorState,
  Field,
  Pagination,
  Select,
  SkeletonList,
  Table,
  type Column,
} from "@/components/ui";
import { listAdminReservations, type Reservation, type ReservationStatus } from "@/lib/api";
import { formatMoney, formatShortDateTime } from "@/lib/format";
import { useApiQuery } from "@/lib/hooks/useApiQuery";
import {
  RESERVATION_STATUS,
  ReservationStatusBadge,
} from "@/components/booking/reservation-ui";
import { CompanySelect, useCompanyScope } from "./CompanyScope";

const PAGE_SIZE = 10;

const STATUS_OPTIONS = (Object.keys(RESERVATION_STATUS) as ReservationStatus[]).map((value) => ({
  value,
  label: RESERVATION_STATUS[value].label,
}));

/** Reservation list (read-only): a company admin sees their own company's, Admin sees all. */
export function ReservationsAdmin() {
  const scope = useCompanyScope();
  const [status, setStatus] = useState<ReservationStatus | "">("");
  const [page, setPage] = useState(1);

  const query = useApiQuery(`admin-reservations:${scope.companyId}:${status}:${page}`, (signal) =>
    listAdminReservations(
      { companyId: scope.companyId, status: status || undefined, page, pageSize: PAGE_SIZE },
      signal,
    ),
  );

  const columns: Column<Reservation>[] = [
    {
      key: "pnr",
      header: "PNR",
      cell: (r) => <span className="font-mono font-semibold tracking-widest">{r.pnr}</span>,
    },
    {
      key: "trip",
      header: "Sefer",
      cell: (r) => (
        <>
          <span className="font-semibold">
            {r.trip.origin.city} → {r.trip.destination.city}
          </span>
          <span className="block font-mono text-xs text-muted">
            {formatShortDateTime(r.trip.departureAt)}
            {scope.isAdmin && ` · ${r.trip.company.name}`}
          </span>
        </>
      ),
    },
    {
      key: "passengers",
      header: "Yolcular",
      hideOnMobile: true,
      cell: (r) => (
        <span className="text-xs">
          {r.items
            .map((item) =>
              item.passenger
                ? `${item.seatNumber}: ${item.passenger.firstName} ${item.passenger.lastName}`
                : `${item.seatNumber}`,
            )
            .join(" · ")}
        </span>
      ),
    },
    {
      key: "amount",
      header: "Tutar",
      align: "right",
      cell: (r) => (
        <span className="font-mono">
          {formatMoney(r.totalAmount)}
          {r.refundedAmount > 0 && (
            <span className="block text-xs text-muted">{formatMoney(r.refundedAmount)} iade</span>
          )}
        </span>
      ),
    },
    { key: "status", header: "Durum", cell: (r) => <ReservationStatusBadge status={r.status} /> },
    {
      key: "created",
      header: "Oluşturulma",
      hideOnMobile: true,
      cell: (r) => <span className="font-mono text-xs">{formatShortDateTime(r.createdAt)}</span>,
    },
  ];

  return (
    <section aria-labelledby="reservations-heading" className="flex flex-col gap-4">
      <div>
        <h2 id="reservations-heading" className="font-display text-lg font-bold">
          Rezervasyonlar
        </h2>
        <p className="text-sm text-muted">
          {scope.label}
          {query.data && ` · ${query.data.totalCount} rezervasyon`}
        </p>
      </div>

      <div className="grid gap-3 rounded-lg border border-line bg-surface p-3 sm:grid-cols-2 lg:grid-cols-3">
        <CompanySelect
          scope={{
            ...scope,
            setCompanyId: (id) => {
              scope.setCompanyId(id);
              setPage(1);
            },
          }}
        />
        <Field label="Durum">
          <Select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as ReservationStatus | "");
              setPage(1);
            }}
          >
            <option value="">Tüm durumlar</option>
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      {query.error ? (
        <ErrorState error={query.error} onRetry={query.reload} />
      ) : !query.data ? (
        <SkeletonList count={4} label="Rezervasyonlar yükleniyor" />
      ) : query.data.items.length === 0 ? (
        <EmptyState icon="ticket" title="Rezervasyon yok" description="Bu süzgeçlere uyan rezervasyon bulunamadı." />
      ) : (
        <>
          <Table caption="Rezervasyonlar" columns={columns} rows={query.data.items} rowKey={(r) => r.id} />
          <Pagination
            page={query.data.page}
            pageSize={query.data.pageSize}
            totalCount={query.data.totalCount}
            onPageChange={setPage}
          />
        </>
      )}
    </section>
  );
}
