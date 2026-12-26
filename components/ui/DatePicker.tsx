"use client";

import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { addDays } from "@/lib/format";
import { IconButton } from "./Button";
import { CONTROL_CLASS } from "./Field";

/**
 * Date picker: a native <input type="date"> (on mobile the operating system's own
 * calendar opens, keyboard and screen reader support come built in) with
 * previous/next day buttons on either side. The value is in "YYYY-MM-DD" format.
 */
export function DatePicker({
  value,
  onChange,
  min,
  max,
  className,
  ...rest
}: {
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type" | "min" | "max">) {
  const canStep = (next: string) => (!min || next >= min) && (!max || next <= max);
  const step = (days: number) => {
    if (!value) return;
    const next = addDays(value, days);
    if (canStep(next)) onChange(next);
  };

  return (
    <div className={cn("flex items-center gap-1", className)}>
      <IconButton
        icon="chevronLeft"
        label="Önceki gün"
        size="sm"
        disabled={!value || !canStep(addDays(value, -1))}
        onClick={() => step(-1)}
      />
      <input
        type="date"
        value={value}
        min={min}
        max={max}
        onChange={(e) => onChange(e.target.value)}
        className={cn(CONTROL_CLASS, "h-10 min-w-0 flex-1 font-mono")}
        {...rest}
      />
      <IconButton
        icon="chevronRight"
        label="Sonraki gün"
        size="sm"
        disabled={!value || !canStep(addDays(value, 1))}
        onClick={() => step(1)}
      />
    </div>
  );
}
