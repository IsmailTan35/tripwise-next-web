/** Koşullu sınıf adlarını birleştirir: cn("a", koşul && "b"). */
export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}
