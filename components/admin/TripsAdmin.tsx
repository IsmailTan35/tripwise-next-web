"use client";

import { useState } from "react";
import {
  Badge,
  Button,
  DatePicker,
  Dialog,
  EmptyState,
  ErrorState,
  Field,
  Pagination,
  Select,
  SkeletonList,
  Table,
  useToast,
  type BadgeTone,
  type Column,
} from "@/components/ui";
import {
  cancelAdminTrip,
  deleteAdminTrip,
  errorMessage,
  listAdminBuses,
  listAdminRoutes,
  listAdminTrips,
  type AdminTrip,
  type TripStatus,
} from "@/lib/api";
import { formatMoney, formatPercent, formatShortDay, formatTime } from "@/lib/format";
import { useApiQuery } from "@/lib/hooks/useApiQuery";
import { useToday } from "@/lib/hooks/useToday";
import { CompanySelect, useCompanyScope } from "./CompanyScope";
import { TripFormDialog } from "./TripFormDialog";

const PAGE_SIZE = 10;

export const TRIP_STATUS: Record<TripStatus, { label: string; tone: BadgeTone }> = {
  Scheduled: { label: "Planlı", tone: "route" },
  Departed: { label: "Yolda", tone: "warn" },
  Completed: { label: "Tamamlandı", tone: "neutral" },
  Cancelled: { label: "İptal", tone: "danger" },
};

const STATUS_OPTIONS = (Object.keys(TRIP_STATUS) as TripStatus[]).map((value) => ({
  value,
  label: TRIP_STATUS[value].label,
}));

type Pending = { kind: "cancel" | "delete"; trip: AdminTrip };

/**
 * Trip management: list (filtered, paged), create, edit, cancel and
 * delete. A company admin sees only their own company's trips; the API
 * enforces the scope.
 */
export function TripsAdmin() {
  const toast = useToast();
  const scope = useCompanyScope();
  const today = useToday();

  // Default: trips from today onward. null = the user has not touched it yet.
  const [fromInput, setFromInput] = useState<string | null>(null);
  const [to, setTo] = useState("");
  const [status, setStatus] = useState<TripStatus | "">("");
  const [routeId, setRouteId] = useState("");
  const [page, setPage] = useState(1);
  const [form, setForm] = useState<{ trip: AdminTrip | null } | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [working, setWorking] = useState(false);

  const from = fromInput ?? today;
  const companyId = scope.companyId;

  const trips = useApiQuery(
    today ? `admin-trips:${companyId}:${from}:${to}:${status}:${routeId}:${page}` : null,
    (signal) =>
      listAdminTrips(
        {
          companyId,
          from: from || undefined,
          to: to || undefined,
          status: status || undefined,
          routeId: routeId || undefined,
          page,
          pageSize: PAGE_SIZE,
        },
        signal,
      ),
  );
  // Form and filter options: a few records per company; fetched in a single page.
  const routes = useApiQuery(`admin-routes:${companyId}`, (signal) =>
    listAdminRoutes({ companyId, pageSize: 100 }, signal),
  );
  const buses = useApiQuery(`admin-buses:${companyId}`, (signal) =>
    listAdminBuses({ companyId, pageSize: 100 }, signal),
  );

  // When a filter changes, go back to the first page.
  const filter = <T,>(setter: (value: T) => void) => (value: T) => {
    setter(value);
    setPage(1);
  };

  const runPending = async () => {
    if (!pending) return;
    setWorking(true);
    try {
      if (pending.kind === "cancel") {
        await cancelAdminTrip(pending.trip.id);
        toast({ title: "Sefer iptal edildi", tone: "ok" });
      } else {
        await deleteAdminTrip(pending.trip.id);
        toast({ title: "Sefer silindi", tone: "ok" });
      }
    } catch (err) {
      toast({
        title: pending.kind === "cancel" ? "Sefer iptal edilemedi" : "Sefer silinemedi",
        description: errorMessage(err),
        tone: "danger",
      });
    } finally {
      setWorking(false);
      setPending(null);
      trips.reload(); // the current state is shown on success and on failure alike
    }
  };

  const columns: Column<AdminTrip>[] = [
    {
      key: "departure",
      header: "Kalkış",
      cell: (trip) => (
        <span className="font-mono whitespace-nowrap">
          {formatShortDay(trip.departureAt)}{" "}
          <span className="font-semibold">{formatTime(trip.departureAt)}</span>
        </span>
      ),
    },
    {
      key: "route",
      header: "Güzergâh",
      cell: (trip) => (
        <>
          <span className="font-semibold">{trip.routeName}</span>
          <span className="block font-mono text-xs text-muted">
            {trip.routeCode}
            {scope.isAdmin && ` · ${trip.companyName}`}
          </span>
        </>
      ),
    },
    {
      key: "bus",
      header: "Otobüs",
      hideOnMobile: true,
      cell: (trip) => <span className="font-mono whitespace-nowrap">{trip.plateNumber}</span>,
    },
    {
      key: "price",
      header: "Taban fiyat",
      align: "right",
      cell: (trip) => <span className="font-mono">{formatMoney(trip.basePrice)}</span>,
    },
    {
      key: "occupancy",
      header: "Satılan",
      align: "right",
      hideOnMobile: true,
      cell: (trip) => (
        <span className="font-mono whitespace-nowrap">
          {trip.soldSeats}/{trip.totalSeats}
          <span className="block text-xs text-muted">
            {trip.totalSeats > 0 ? formatPercent(trip.soldSeats / trip.totalSeats) : "—"}
            {trip.heldSeats > 0 && ` · ${trip.heldSeats} tutuluyor`}
          </span>
        </span>
      ),
    },
    {
      key: "status",
      header: "Durum",
      cell: (trip) => <Badge tone={TRIP_STATUS[trip.status].tone}>{TRIP_STATUS[trip.status].label}</Badge>,
    },
    {
      key: "actions",
      header: <span className="sr-only">İşlemler</span>,
      align: "right",
      cell: (trip) =>
        trip.status === "Scheduled" ? (
          <span className="inline-flex gap-1">
            <Button size="sm" icon="edit" onClick={() => setForm({ trip })}>
              Düzenle
            </Button>
            {trip.soldSeats + trip.heldSeats > 0 ? (
              <Button size="sm" variant="danger" onClick={() => setPending({ kind: "cancel", trip })}>
                İptal et
              </Button>
            ) : (
              <>
                <Button size="sm" variant="ghost" onClick={() => setPending({ kind: "cancel", trip })}>
                  İptal et
                </Button>
                <Button size="sm" variant="danger" onClick={() => setPending({ kind: "delete", trip })}>
                  Sil
                </Button>
              </>
            )}
          </span>
        ) : null,
    },
  ];

  return (
    <section aria-labelledby="trips-heading" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="trips-heading" className="font-display text-lg font-bold">
            Seferler
          </h2>
          <p className="text-sm text-muted">
            {scope.label}
            {trips.data && ` · ${trips.data.totalCount} sefer`}
          </p>
        </div>
        <Button
          variant="primary"
          icon="plus"
          disabled={!routes.data || !buses.data}
          onClick={() => setForm({ trip: null })}
        >
          Yeni sefer
        </Button>
      </div>

      <div className="grid gap-3 rounded-lg border border-line bg-surface p-3 sm:grid-cols-2 lg:grid-cols-5">
        <CompanySelect scope={{ ...scope, setCompanyId: filter(scope.setCompanyId) }} />
        <Field label="Kalkış (en erken)">
          <DatePicker value={from} onChange={filter(setFromInput)} />
        </Field>
        <Field label="Kalkış (en geç)">
          <DatePicker value={to} onChange={filter(setTo)} min={from || undefined} />
        </Field>
        <Field label="Güzergâh">
          <Select value={routeId} disabled={!routes.data} onChange={(e) => filter(setRouteId)(e.target.value)}>
            <option value="">Tüm güzergâhlar</option>
            {routes.data?.items.map((route) => (
              <option key={route.id} value={route.id}>
                {route.code} · {route.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Durum">
          <Select
            value={status}
            onChange={(e) => filter(setStatus)(e.target.value as TripStatus | "")}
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

      {trips.error ? (
        <ErrorState error={trips.error} onRetry={trips.reload} />
      ) : !trips.data ? (
        <SkeletonList count={4} label="Seferler yükleniyor" />
      ) : trips.data.items.length === 0 ? (
        <EmptyState
          icon="bus"
          title="Bu süzgeçlere uyan sefer yok"
          description="Tarih aralığını genişletin ya da yeni bir sefer oluşturun."
        />
      ) : (
        <>
          <Table
            caption="Seferler"
            columns={columns}
            rows={trips.data.items}
            rowKey={(trip) => trip.id}
          />
          <Pagination
            page={trips.data.page}
            pageSize={trips.data.pageSize}
            totalCount={trips.data.totalCount}
            onPageChange={setPage}
          />
        </>
      )}

      {form && routes.data && buses.data && (
        <TripFormDialog
          trip={form.trip}
          routes={routes.data.items}
          buses={buses.data.items}
          onClose={() => {
            setForm(null);
            // The dialog may have been closed after a 409; make the list show the current record.
            trips.reload();
          }}
          onSaved={(saved, mode) => {
            setForm(null);
            toast({
              title: mode === "created" ? "Sefer oluşturuldu" : "Sefer güncellendi",
              description: `${saved.routeName} · ${formatShortDay(saved.departureAt)} ${formatTime(saved.departureAt)}`,
              tone: "ok",
            });
            trips.reload();
          }}
        />
      )}

      <Dialog
        open={!!pending}
        onClose={() => setPending(null)}
        title={pending?.kind === "delete" ? "Sefer silinsin mi?" : "Sefer iptal edilsin mi?"}
        description={
          pending &&
          `${pending.trip.routeName} · ${formatShortDay(pending.trip.departureAt)} ${formatTime(pending.trip.departureAt)}`
        }
        footer={
          <>
            <Button onClick={() => setPending(null)}>Vazgeç</Button>
            <Button variant="danger" loading={working} onClick={runPending}>
              {pending?.kind === "delete" ? "Sil" : "Seferi iptal et"}
            </Button>
          </>
        }
      >
        <p className="p-4 text-sm text-muted">
          {pending?.kind === "delete"
            ? "Satışı ve rezervasyonu olmayan sefer kalıcı olarak silinir."
            : pending && pending.trip.soldSeats > 0
              ? `Bu seferde ${pending.trip.soldSeats} satılmış koltuk var. Sefer iptal edilince satışa kapanır; işlem geri alınamaz.`
              : "Sefer satışa kapanır ve listede “İptal” olarak kalır; işlem geri alınamaz."}
        </p>
      </Dialog>
    </section>
  );
}
