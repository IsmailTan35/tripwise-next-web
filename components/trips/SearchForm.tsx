"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, DatePicker, Field, IconButton, Select } from "@/components/ui";
import { errorMessage, listCities } from "@/lib/api";
import { cn } from "@/lib/cn";
import { addDays } from "@/lib/format";
import { useApiQuery } from "@/lib/hooks/useApiQuery";
import { useToday } from "@/lib/hooks/useToday";
import { tripsHref } from "./search-params";

/** Sales horizon: 30 days starting today. */
const HORIZON_DAYS = 30;

/**
 * Trip search form: origin, destination, date. On submit it goes to the results page
 * (/trips?origin=..&destination=..&date=..); the search state lives in the URL.
 * It is used empty on the home page and filled with the current search on the results page.
 *
 * Cities are derived from the `GET /api/stations` response. Until the list arrives the
 * selects are disabled; if it cannot be fetched, the reason and "Yeniden dene" appear below the form.
 */
export function SearchForm({
  initial,
  className,
}: {
  initial?: { origin?: string; destination?: string; date?: string };
  className?: string;
}) {
  const router = useRouter();
  const today = useToday();

  const [origin, setOrigin] = useState(initial?.origin ?? "");
  const [destination, setDestination] = useState(initial?.destination ?? "");
  // null: the user has not picked a date yet; "today" is shown (see useToday).
  const [pickedDate, setPickedDate] = useState<string | null>(initial?.date ?? null);
  const [error, setError] = useState<string | null>(null);

  const date = pickedDate ?? today;

  const cities = useApiQuery("cities", listCities);
  // Show a city from the URL as selected even if it is not in the list (e.g. a hand-typed address).
  const cityOptions = [
    ...new Set([...(cities.data ?? []), ...[origin, destination].filter(Boolean)]),
  ].map((city) => ({ value: city, label: city }));
  const cityPlaceholder = cities.loading ? "Şehirler yükleniyor…" : "Şehir seçin";

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!origin || !destination) return setError("Kalkış ve varış şehrini seçin.");
    if (origin === destination) return setError("Kalkış ve varış şehri aynı olamaz.");
    if (!date) return setError("Yolculuk tarihini seçin.");
    if (today && date < today) return setError("Geçmiş bir tarih için sefer aranamaz.");
    setError(null);
    router.push(tripsHref({ origin, destination, date }));
  };

  const swap = () => {
    setOrigin(destination);
    setDestination(origin);
    setError(null);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className={cn("flex flex-col gap-3", className)}>
      <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr_minmax(15rem,1fr)_auto] md:items-end">
        <Field label="Nereden">
          <Select
            name="origin"
            value={origin}
            onChange={(e) => {
              setOrigin(e.target.value);
              setError(null);
            }}
            options={cityOptions}
            placeholder={cityPlaceholder}
            disabled={!cities.data}
          />
        </Field>
        <IconButton
          icon="swap"
          label="Kalkış ve varışı değiştir"
          onClick={swap}
          className="mx-auto rotate-0 border border-line bg-surface md:rotate-90"
        />
        <Field label="Nereye">
          <Select
            name="destination"
            value={destination}
            onChange={(e) => {
              setDestination(e.target.value);
              setError(null);
            }}
            options={cityOptions.map((option) => ({
              ...option,
              disabled: option.value === origin,
            }))}
            placeholder={cityPlaceholder}
            disabled={!cities.data}
          />
        </Field>
        <Field label="Tarih">
          <DatePicker
            name="date"
            value={date}
            onChange={(value) => {
              setPickedDate(value);
              setError(null);
            }}
            min={today || undefined}
            max={today ? addDays(today, HORIZON_DAYS) : undefined}
          />
        </Field>
        <Button
          type="submit"
          variant="primary"
          icon="search"
          className="md:h-10"
          disabled={!cities.data}
        >
          Sefer ara
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {!!cities.error && (
        <p role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-danger">
          Şehir listesi alınamadı: {errorMessage(cities.error)}
          <Button variant="ghost" size="sm" icon="refresh" onClick={cities.reload}>
            Yeniden dene
          </Button>
        </p>
      )}
    </form>
  );
}
