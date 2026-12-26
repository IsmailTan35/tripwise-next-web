"use client";

import { useRouter, useSearchParams } from "next/navigation";
import {
  ButtonLink,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  Pagination,
  SkeletonList,
} from "@/components/ui";
import { listCompanies, searchTrips } from "@/lib/api";
import { formatIsoDay } from "@/lib/format";
import { useApiQuery } from "@/lib/hooks/useApiQuery";
import { SearchForm } from "./SearchForm";
import { parseTripSearch, toSearchQuery, tripsHref, type TripSearchState } from "./search-params";
import { TripCard } from "./TripCard";
import { TripFilters, type TripFilterValues } from "./TripFilters";

/** Trip search results: search form, filters, result cards and pagination. */
export function TripResults() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const search = parseTripSearch(searchParams);

  const trips = useApiQuery(search ? `trips:${tripsHref(search)}` : null, (signal) =>
    searchTrips(toSearchQuery(search!), signal),
  );
  const companies = useApiQuery("companies", listCompanies);

  if (!search) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-10">
        <EmptyState
          icon="search"
          title="Önce bir arama yapın"
          description="Sefer listesi için kalkış şehri, varış şehri ve tarih gerekli."
          action={
            <ButtonLink href="/" variant="primary" icon="search">
              Sefer ara
            </ButtonLink>
          }
        />
      </div>
    );
  }

  const update = (next: Partial<TripSearchState>) =>
    router.replace(tripsHref({ ...search, ...next }), { scroll: false });

  // When a filter changes, go back to the first page.
  const setFilters = (filters: TripFilterValues) =>
    update({ timeWindow: undefined, maxPrice: undefined, company: undefined, ...filters, page: 1 });

  const filtered = !!(search.timeWindow || search.maxPrice || search.company);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8">
      <Card>
        {/* key: when the search in the URL changes the form is rebuilt with the new values. */}
        <SearchForm
          key={`${search.origin}|${search.destination}|${search.date}`}
          initial={search}
        />
      </Card>

      <header>
        <p className="font-mono text-xs tracking-widest text-route uppercase">
          {formatIsoDay(search.date)}
        </p>
        <h1 className="mt-1 flex flex-wrap items-center gap-x-3 font-display text-2xl font-bold tracking-tight">
          {search.origin}
          <Icon name="arrowRight" size={22} className="text-accent" />
          {search.destination}
        </h1>
        <p aria-live="polite" className="mt-1.5 text-sm text-muted">
          {trips.loading
            ? "Seferler aranıyor…"
            : trips.data
              ? `${trips.data.totalCount} sefer bulundu${filtered ? " (süzgeçler uygulanıyor)" : ""}`
              : " "}
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[17rem_1fr] lg:items-start">
        <aside aria-label="Süzgeçler">
          {/* On narrow screens the filters sit in a collapsible section; on wide screens they are always open. */}
          <details className="group rounded-lg border border-line bg-surface lg:hidden">
            <summary className="flex items-center gap-2 px-4 py-3 text-sm font-semibold">
              <Icon name="filter" size={16} />
              Süzgeçler
              {filtered && <span className="size-2 rounded-full bg-accent" aria-label="etkin" />}
              <Icon
                name="chevronDown"
                size={16}
                className="ml-auto transition-transform group-open:rotate-180"
              />
            </summary>
            <div className="border-t border-line p-4">
              <TripFilters values={search} companies={companies.data} onChange={setFilters} />
            </div>
          </details>
          <Card className="hidden lg:block">
            <TripFilters values={search} companies={companies.data} onChange={setFilters} />
          </Card>
        </aside>

        <section aria-label="Seferler" className="flex min-w-0 flex-col gap-3">
          {trips.loading ? (
            <SkeletonList count={4} label="Seferler yükleniyor" />
          ) : trips.error ? (
            <ErrorState error={trips.error} onRetry={trips.reload} />
          ) : trips.data && trips.data.items.length > 0 ? (
            <>
              <ul className="flex flex-col gap-3">
                {trips.data.items.map((trip) => (
                  <li key={trip.id}>
                    <TripCard trip={trip} />
                  </li>
                ))}
              </ul>
              <Pagination
                page={trips.data.page}
                pageSize={trips.data.pageSize}
                totalCount={trips.data.totalCount}
                onPageChange={(page) => {
                  update({ page });
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="mt-3"
              />
            </>
          ) : (
            <EmptyState
              icon="bus"
              title={filtered ? "Süzgeçlere uyan sefer yok" : "Bu tarihte sefer bulunamadı"}
              description={
                filtered
                  ? "Süzgeçleri gevşetmeyi ya da temizlemeyi deneyin."
                  : "Başka bir tarih ya da güzergâh deneyin."
              }
            />
          )}
        </section>
      </div>
    </div>
  );
}
