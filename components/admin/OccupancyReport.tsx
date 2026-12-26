"use client";

import { useState } from "react";
import {
  Card,
  DatePicker,
  EmptyState,
  ErrorState,
  Field,
  Skeleton,
  Table,
  type Column,
} from "@/components/ui";
import { getRouteOccupancy, OCCUPANCY_MAX_RANGE_DAYS, type RouteOccupancyRow } from "@/lib/api";
import { addDays, formatIsoDay, formatMoney, formatPercent } from "@/lib/format";
import { useApiQuery } from "@/lib/hooks/useApiQuery";
import { useToday } from "@/lib/hooks/useToday";
import { CompanySelect, useCompanyScope } from "./CompanyScope";

/** Varsayılan aralık: bugünden başlayarak iki hafta. */
const DEFAULT_RANGE_DAYS = 13;

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card>
      <p className="text-xs font-semibold tracking-wide text-muted uppercase">{label}</p>
      <p className="mt-1 font-mono text-2xl font-semibold">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
    </Card>
  );
}

/**
 * Güzergâh başına doluluk çubukları (yatay, tek seri). Kütüphane kullanılmaz:
 * çubuk, genişliği orana eşit bir `div`'dir. Tek seri olduğu için tek renk
 * (güzergâh rengi) yeter ve lejant gerekmez; değer her çubuğun yanında metin
 * olarak yazılır, yani bilgi renge bağlı değildir. Aynı veri altta tablo
 * olarak da durur (ekran okuyucu ve kesin sayılar için).
 */
function OccupancyBars({ rows, showCompany }: { rows: RouteOccupancyRow[]; showCompany: boolean }) {
  return (
    <figure className="m-0">
      <figcaption className="sr-only">
        Güzergâh bazında doluluk oranı; aynı veriler aşağıdaki tabloda da yer alır.
      </figcaption>
      <ul className="flex flex-col gap-3">
        {rows.map((row) => {
          const percent = Math.min(100, Math.max(0, row.occupancyRate * 100));
          return (
            <li
              key={`${row.routeId}`}
              title={`${row.routeName}: ${row.soldSeats}/${row.totalSeats} koltuk, ${row.tripCount} sefer, ${formatMoney(row.revenue)}`}
              className="grid grid-cols-[1fr_3.5rem] items-center gap-x-3 gap-y-1 text-sm sm:grid-cols-[11rem_1fr_3.5rem]"
            >
              {/* Dar ekranda ad çubuğun üstüne geçer ki çubuğa yer kalsın. */}
              <span className="col-span-2 min-w-0 sm:col-span-1">
                <span className="block truncate font-semibold">{row.routeName}</span>
                <span className="block truncate font-mono text-xs text-muted">
                  {row.routeCode}
                  {showCompany && ` · ${row.companyName}`}
                </span>
              </span>
              {/* Ölçek 0-100 sabittir; çubuk sıfırdan başlar ve veri ucunda yuvarlanır. */}
              <span className="relative block h-4 rounded-sm bg-raised" aria-hidden="true">
                <span
                  className="absolute inset-y-0 left-0 rounded-r-sm bg-route"
                  style={{ width: `${percent}%`, minWidth: row.soldSeats > 0 ? 2 : 0 }}
                />
              </span>
              <span className="text-right font-mono tabular-nums">
                {formatPercent(row.occupancyRate)}
              </span>
            </li>
          );
        })}
      </ul>
      <div
        aria-hidden="true"
        className="mt-2 grid grid-cols-[1fr_3.5rem] gap-3 font-mono text-[0.7rem] text-muted sm:grid-cols-[11rem_1fr_3.5rem]"
      >
        <span className="hidden sm:block" />
        <span className="flex justify-between border-t border-line pt-1">
          <span>%0</span>
          <span>%50</span>
          <span>%100</span>
        </span>
        <span />
      </div>
    </figure>
  );
}

/**
 * Doluluk raporu: `GET /api/reports/route-occupancy?from=&to=&companyId=`.
 * Seçilen tarih aralığında kalkan seferlerin güzergâh bazında satılan koltuk
 * oranı ve geliri. Firma yöneticisi yalnızca kendi firmasını görür.
 */
export function OccupancyReport() {
  const scope = useCompanyScope();
  const today = useToday();
  const [fromInput, setFromInput] = useState<string | null>(null);
  const [toInput, setToInput] = useState<string | null>(null);

  const from = fromInput ?? today;
  const to = toInput ?? (today ? addDays(today, DEFAULT_RANGE_DAYS) : "");
  const rangeError =
    from && to && to < from
      ? "Bitiş tarihi başlangıçtan önce olamaz."
      : from && to && addDays(from, OCCUPANCY_MAX_RANGE_DAYS - 1) < to
        ? `Rapor aralığı en fazla ${OCCUPANCY_MAX_RANGE_DAYS} gün olabilir.`
        : null;
  const ready = !!from && !!to && !rangeError;

  const report = useApiQuery(
    ready ? `occupancy:${scope.companyId}:${from}:${to}` : null,
    (signal) => getRouteOccupancy({ from, to, companyId: scope.companyId }, signal),
  );

  // En dolu güzergâh üstte; eşitlikte ada göre.
  const rows = report.data
    ? [...report.data].sort(
        (a, b) => b.occupancyRate - a.occupancyRate || a.routeName.localeCompare(b.routeName, "tr"),
      )
    : undefined;

  const totals = rows?.reduce(
    (sum, row) => ({
      trips: sum.trips + row.tripCount,
      seats: sum.seats + row.totalSeats,
      sold: sum.sold + row.soldSeats,
      revenue: sum.revenue + row.revenue,
    }),
    { trips: 0, seats: 0, sold: 0, revenue: 0 },
  );

  const columns: Column<RouteOccupancyRow>[] = [
    {
      key: "route",
      header: "Güzergâh",
      cell: (row) => (
        <>
          <span className="font-semibold">{row.routeName}</span>
          <span className="block font-mono text-xs text-muted">{row.routeCode}</span>
        </>
      ),
    },
    ...(scope.isAdmin
      ? [{ key: "company", header: "Firma", cell: (row: RouteOccupancyRow) => row.companyName }]
      : []),
    {
      key: "trips",
      header: "Sefer",
      align: "right",
      cell: (row) => <span className="font-mono">{row.tripCount}</span>,
    },
    {
      key: "seats",
      header: "Toplam koltuk",
      align: "right",
      hideOnMobile: true,
      cell: (row) => <span className="font-mono">{row.totalSeats}</span>,
    },
    {
      key: "sold",
      header: "Satılan",
      align: "right",
      cell: (row) => <span className="font-mono">{row.soldSeats}</span>,
    },
    {
      key: "rate",
      header: "Doluluk",
      align: "right",
      cell: (row) => <span className="font-mono font-semibold">{formatPercent(row.occupancyRate)}</span>,
    },
    {
      key: "revenue",
      header: "Gelir",
      align: "right",
      hideOnMobile: true,
      cell: (row) => <span className="font-mono">{formatMoney(row.revenue)}</span>,
    },
  ];

  return (
    <section aria-labelledby="occupancy-heading" className="flex flex-col gap-4">
      <div>
        <h2 id="occupancy-heading" className="font-display text-lg font-bold">
          Doluluk raporu
        </h2>
        <p className="text-sm text-muted">
          {scope.label}
          {ready && ` · ${formatIsoDay(from)} – ${formatIsoDay(to)} arasında kalkan seferler`}
        </p>
      </div>

      <div className="grid gap-3 rounded-lg border border-line bg-surface p-3 sm:grid-cols-2 lg:grid-cols-3">
        <CompanySelect scope={scope} />
        <Field label="Başlangıç">
          <DatePicker value={from} onChange={setFromInput} />
        </Field>
        <Field label="Bitiş" error={rangeError}>
          <DatePicker value={to} onChange={setToInput} aria-invalid={!!rangeError} />
        </Field>
      </div>

      {!ready ? (
        rangeError ? (
          <EmptyState icon="calendar" title="Tarih aralığını düzeltin" description={rangeError} />
        ) : (
          <Skeleton className="h-64 w-full" />
        )
      ) : report.error ? (
        <ErrorState error={report.error} onRetry={report.reload} />
      ) : !rows || !totals ? (
        <div role="status" aria-label="Rapor yükleniyor" className="flex flex-col gap-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon="chart"
          title="Bu aralıkta sefer yok"
          description="Tarih aralığını genişletin."
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat
              label="Ortalama doluluk"
              value={formatPercent(totals.seats > 0 ? totals.sold / totals.seats : 0)}
              hint="satılan / toplam koltuk"
            />
            <Stat label="Satılan koltuk" value={`${totals.sold}`} hint={`${totals.seats} koltuktan`} />
            <Stat label="Sefer" value={`${totals.trips}`} hint={`${rows.length} güzergâh`} />
            <Stat label="Gelir" value={formatMoney(totals.revenue)} />
          </div>

          <Card>
            <h3 className="mb-4 font-display text-base font-bold">Güzergâh bazında doluluk</h3>
            <OccupancyBars rows={rows} showCompany={scope.isAdmin} />
          </Card>

          <Table
            caption="Güzergâh bazında doluluk"
            columns={columns}
            rows={rows}
            rowKey={(row) => row.routeId}
          />
        </>
      )}
    </section>
  );
}
