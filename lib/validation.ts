/**
 * Small form validation helpers. Hand-written to avoid adding a dependency;
 * the rules are a UI-side pre-check of the API's FluentValidation rules,
 * the final say is always the server's (400 ProblemDetails -> field errors, see toFormErrors).
 */

export type Rule<T> = (value: T) => string | null;
export type FieldErrors<K extends string> = Partial<Record<K, string>>;

export const required =
  (message = "Bu alan zorunlu"): Rule<string> =>
  (value) =>
    value.trim() ? null : message;

export const email =
  (message = "Geçerli bir e-posta adresi girin"): Rule<string> =>
  (value) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? null : message;

export const minLength =
  (length: number, message = `En az ${length} karakter olmalı`): Rule<string> =>
  (value) =>
    value.length >= length ? null : message;

/** Same as the API rule (AuthValidators): at least 8 characters; an uppercase letter, a lowercase letter and a digit. */
export const password = (): Rule<string> => (value) => {
  if (value.length < 8) return "Parola en az 8 karakter olmalı";
  if (!/\p{Ll}/u.test(value) || !/\p{Lu}/u.test(value)) {
    return "Parola büyük ve küçük harf içermeli";
  }
  if (!/\d/.test(value)) return "Parola en az bir rakam içermeli";
  return null;
};

/** Returns the message of the first failing rule. */
export function check<T>(value: T, ...rules: Rule<T>[]): string | null {
  for (const rule of rules) {
    const message = rule(value);
    if (message) return message;
  }
  return null;
}

/** Collects the non-null errors; returns an empty object if there are none. */
export function collectErrors<K extends string>(
  entries: Record<K, string | null>,
): FieldErrors<K> {
  const errors: FieldErrors<K> = {};
  for (const key of Object.keys(entries) as K[]) {
    const message = entries[key];
    if (message) errors[key] = message;
  }
  return errors;
}

export function hasErrors(errors: object): boolean {
  return Object.keys(errors).length > 0;
}
