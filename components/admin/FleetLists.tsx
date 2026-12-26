"use client";

import { useState, type ReactNode } from "react";
import {
  Badge,
  EmptyState,
  ErrorState,
  Pagination,
  SkeletonList,
  Table,
  type Column,
} from "@/components/ui";
import {
  listAdminBuses,
  listAdminRoutes,
  type AdminBus,
  type AdminRoute,
  type Paged,
} from "@/lib/api";
import { formatDuration } from "@/lib/format";
import { useApiQuery } from "@/lib/hooks/useApiQuery";
import { CompanySelect, useCompanyScope, type CompanyScope } from "./CompanyScope";

const PAGE_SIZE = 10;

const ActiveBadge = ({ active }: { active: boolean }) =>
  active ? <Badge tone="ok">Etkin</Badge> : <Badge tone="neutral">Pasif</Badge>;

/** Salt okunur yönetim listesinin ortak iskeleti: başlık, firma süzgeci, tablo, sayfalama. */
function AdminList<T>({
  title,
  unit,
  queryKey,
  fetcher,
  columns,
  rowKey,
  note,
}: {
  title: string;
  unit: string;
  queryKey: string;
  fetcher: (
    query: { companyId?: string; page: number; pageSize: number },
    signal: AbortSignal,
  ) => Promise<Paged<T>>;
  columns: (scope: CompanyScope) => Column<T>[];
  rowKey: (row: T) => string;
  note: ReactNode;
}) {
  const scope = useCompanyScope();
  const [page, setPage] = useState(1);
  const query = useApiQuery(`${queryKey}:${scope.companyId}:${page}`, (signal) =>
    fetcher({ companyId: scope.companyId, page, pageSize: PAGE_SIZE }, signal),
  );

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold">{title}</h2>
          <p className="text-sm text-muted">
            {scope.label}
            {query.data && ` · ${query.data.totalCount} ${unit}`}
          </p>
        </div>
        <CompanySelect
          className="w-full sm:w-64"
          scope={{
            ...scope,
            setCompanyId: (id) => {
              scope.setCompanyId(id);
              setPage(1);
            },
          }}
        />
      </div>
      {query.error ? (
        <ErrorState error={query.error} onRetry={query.reload} />
      ) : !query.data ? (
        <SkeletonList count={3} label={`${title} yükleniyor`} />
      ) : query.data.items.length === 0 ? (
        <EmptyState icon="info" title={`Kayıtlı ${unit} yok`} />
      ) : (
        <>
          <Table caption={title} columns={columns(scope)} rows={query.data.items} rowKey={rowKey} />
          <Pagination
            page={query.data.page}
            pageSize={query.data.pageSize}
            totalCount={query.data.totalCount}
            onPageChange={setPage}
          />
        </>
      )}
      <p className="text-xs text-muted">{note}</p>
    </section>
  );
}

export function BusesAdmin() {
  return (
    <AdminList<AdminBus>
      title="Otobüsler"
      unit="otobüs"
      queryKey="admin-bus-list"
      fetcher={listAdminBuses}
      rowKey={(bus) => bus.id}
      note="Bu liste salt okunurdur. Otobüs ekleme ve düzenleme API'de hazır (POST/PUT /api/admin/buses); arayüz formu henüz yazılmadı."
      columns={(scope) => [
        {
          key: "plate",
          header: "Plaka",
          cell: (bus) => <span className="font-mono font-semibold whitespace-nowrap">{bus.plateNumber}</span>,
        },
        {
          key: "model",
          header: "Model",
          cell: (bus) => (
            <>
              {bus.model}
              {scope.isAdmin && <span className="block text-xs text-muted">{bus.companyName}</span>}
            </>
          ),
        },
        { key: "layout", header: "Düzen", cell: (bus) => <Badge tone="route">{bus.layout}</Badge> },
        {
          key: "seats",
          header: "Koltuk",
          align: "right",
          cell: (bus) => <span className="font-mono">{bus.seatCount}</span>,
        },
        {
          key: "amenities",
          header: "Olanaklar",
          hideOnMobile: true,
          cell: (bus) => <span className="font-mono text-xs text-muted">{bus.amenities.join(" · ")}</span>,
        },
        { key: "active", header: "Durum", cell: (bus) => <ActiveBadge active={bus.isActive} /> },
      ]}
    />
  );
}

export function RoutesAdmin() {
  return (
    <AdminList<AdminRoute>
      title="Güzergâhlar"
      unit="güzergâh"
      queryKey="admin-route-list"
      fetcher={listAdminRoutes}
      rowKey={(route) => route.id}
      note="Bu liste salt okunurdur. Güzergâh ekleme ve düzenleme API'de hazır (POST/PUT /api/admin/routes); arayüz formu henüz yazılmadı."
      columns={(scope) => [
        {
          key: "code",
          header: "Kod",
          cell: (route) => <span className="font-mono font-semibold whitespace-nowrap">{route.code}</span>,
        },
        {
          key: "name",
          header: "Güzergâh",
          cell: (route) => (
            <>
              <span className="font-semibold">{route.name}</span>
              {scope.isAdmin && <span className="block text-xs text-muted">{route.companyName}</span>}
            </>
          ),
        },
        {
          key: "distance",
          header: "Mesafe",
          align: "right",
          hideOnMobile: true,
          cell: (route) => <span className="font-mono">{route.distanceKm} km</span>,
        },
        {
          key: "duration",
          header: "Süre",
          align: "right",
          cell: (route) => <span className="font-mono whitespace-nowrap">{formatDuration(route.durationMinutes)}</span>,
        },
        { key: "active", header: "Durum", cell: (route) => <ActiveBadge active={route.isActive} /> },
      ]}
    />
  );
}
