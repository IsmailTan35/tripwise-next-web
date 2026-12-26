/**
 * Küçük form doğrulama yardımcıları. Bağımlılık eklememek için elle yazıldı;
 * kurallar API'deki FluentValidation kurallarının arayüzdeki ön denetimidir,
 * kesin karar her zaman sunucudadır (400 ProblemDetails -> alan hataları, bkz. toFormErrors).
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

/** API'deki kuralla aynı (AuthValidators): en az 8 karakter; büyük harf, küçük harf ve rakam. */
export const password = (): Rule<string> => (value) => {
  if (value.length < 8) return "Parola en az 8 karakter olmalı";
  if (!/\p{Ll}/u.test(value) || !/\p{Lu}/u.test(value)) {
    return "Parola büyük ve küçük harf içermeli";
  }
  if (!/\d/.test(value)) return "Parola en az bir rakam içermeli";
  return null;
};

/** İlk başarısız kuralın mesajını döndürür. */
export function check<T>(value: T, ...rules: Rule<T>[]): string | null {
  for (const rule of rules) {
    const message = rule(value);
    if (message) return message;
  }
  return null;
}

/** null olmayan hataları toplar; hata yoksa boş nesne döner. */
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
