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
 * Result filters: time window, maximum price, company. It holds no state of its own;
 * the value comes from the URL and changes are reported via `onChange` (see TripResults).
 */
export function TripFilters({
  values,
  companies,
  onChange,
}: {
  values: TripFilterValues;
  /** undefined: the company list is loading or could not be fetched; the select stays disabled. */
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

      {/* key: when the value in the URL changes (e.g. the filters are cleared) the field resets. */}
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

/** To avoid searching on every keystroke, the value is reported on Enter or on blur. */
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
