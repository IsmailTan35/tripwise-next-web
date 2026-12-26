"use client";

import { useState } from "react";
import { Button, Field, Input, Segmented, Select } from "@/components/ui";
import { TIME_WINDOWS, type Company, type TimeWindow } from "@/lib/api";

export type TripFilterValues = {
  timeWindow?: TimeWindow;
  maxPrice?: number;
  company?: string;
};

const WINDOW_OPTIONS: ReadonlyArray<{ value: TimeWindow | "all"; label: string }> = [
  { value: "all", label: "Tümü" },
  ...TIME_WINDOWS.map((w) => ({ value: w.value, label: w.label })),
];

/**
 * Sonuç süzgeçleri: zaman dilimi, azami fiyat, firma. Durumu kendisi tutmaz;
 * değer URL'den gelir, değişiklik `onChange` ile bildirilir (bkz. TripResults).
 */
export function TripFilters({
  values,
  companies,
  onChange,
}: {
  values: TripFilterValues;
  /** undefined: firma listesi yükleniyor ya da alınamadı; seçim devre dışı kalır. */
  companies: Company[] | undefined;
  onChange: (values: TripFilterValues) => void;
}) {
  const active = !!(values.timeWindow || values.maxPrice || values.company);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-semibold tracking-wide text-muted uppercase">
          Kalkış saati
        </span>
        <Segmented
          label="Kalkış saati"
          value={values.timeWindow ?? "all"}
          onChange={(value) =>
            onChange({ ...values, timeWindow: value === "all" ? undefined : value })
          }
          options={WINDOW_OPTIONS}
        />
      </div>

      {/* key: URL'deki değer değişince (ör. süzgeçler temizlenince) alan sıfırlanır. */}
      <MaxPriceField
        key={values.maxPrice ?? "none"}
        value={values.maxPrice}
        onCommit={(maxPrice) => onChange({ ...values, maxPrice })}
      />

      <Field label="Firma">
        <Select
          value={values.company ?? ""}
          disabled={!companies}
          onChange={(e) => onChange({ ...values, company: e.target.value || undefined })}
        >
          <option value="">Tüm firmalar</option>
          {companies?.map((company) => (
            <option key={company.id} value={company.slug}>
              {company.name}
            </option>
          ))}
        </Select>
      </Field>

      {active && (
        <Button variant="ghost" size="sm" icon="close" onClick={() => onChange({})}>
          Süzgeçleri temizle
        </Button>
      )}
    </div>
  );
}

/** Yazarken her tuşta arama yapmamak için değer Enter ya da odak kaybında bildirilir. */
function MaxPriceField({
  value,
  onCommit,
}: {
  value: number | undefined;
  onCommit: (value: number | undefined) => void;
}) {
  const [draft, setDraft] = useState(value ? String(value) : "");

  const commit = () => {
    const parsed = Number(draft);
    const next = draft.trim() && Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
    if (next !== value) onCommit(next);
  };

  return (
    <Field label="Azami fiyat (₺)" hint="Enter'a basınca uygulanır.">
      <Input
        type="number"
        inputMode="numeric"
        min={0}
        step={50}
        placeholder="Sınır yok"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
        }}
        className="font-mono"
      />
    </Field>
  );
}
