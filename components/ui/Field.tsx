import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export const CONTROL_CLASS =
  "w-full rounded-md border border-line bg-surface px-3 text-sm text-fg placeholder:text-muted " +
  "transition-colors hover:border-muted/60 focus-visible:border-route " +
  "disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-danger";

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(CONTROL_CLASS, "h-10", className)} {...rest} />;
}

/**
 * Yerel <select>. Seçenekleri `options` ile ya da `children` olarak verin.
 * `placeholder` verilirse seçilemeyen boş bir ilk seçenek eklenir.
 */
export function Select({
  className,
  options,
  placeholder,
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & {
  options?: ReadonlyArray<{ value: string; label: string; disabled?: boolean }>;
  placeholder?: string;
}) {
  return (
    <select className={cn(CONTROL_CLASS, "h-10 pr-8", className)} {...rest}>
      {placeholder !== undefined && (
        <option value="" disabled>
          {placeholder}
        </option>
      )}
      {options?.map((option) => (
        <option key={option.value} value={option.value} disabled={option.disabled}>
          {option.label}
        </option>
      ))}
      {children}
    </select>
  );
}

/**
 * Etiket + denetim + yardım/hata metni. Denetimi `children` olarak verin:
 * <Field label="E-posta" error={errors.email}><Input ... /></Field>
 * Denetime `aria-invalid={!!error}` vermek kırmızı kenarlığı açar.
 */
export function Field({
  label,
  hint,
  error,
  className,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={cn("flex flex-col gap-1.5 text-sm", className)}>
      <span className="text-xs font-semibold tracking-wide text-muted uppercase">{label}</span>
      {children}
      {error ? (
        <span role="alert" className="text-xs text-danger">
          {error}
        </span>
      ) : (
        hint && <span className="text-xs text-muted">{hint}</span>
      )}
    </label>
  );
}
