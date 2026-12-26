/**
 * The single type for API errors in the UI. Server errors arrive in the RFC 9457
 * `ProblemDetails` format; network errors (API down, CORS, timeout) are
 * converted to the same class so pages write a single `catch`.
 */

import type { Dto } from "./types";

/**
 * The API's error body, from the schema (`ValidationProblemDetails`: ProblemDetails +
 * field errors). `code` is the machine-readable error code ("trip.not_found");
 * `traceId` is the trace id to attach to a support ticket.
 */
export type ProblemDetails = Dto<"ValidationProblemDetails">;

export type ApiErrorKind =
  | "network" // the API could not be reached at all
  | "unauthorized" // 401: no session or it could not be refreshed
  | "forbidden" // 403: the role is not sufficient
  | "notFound" // 404
  | "conflict" // 409: e.g. the seat was taken by someone else
  | "validation" // 400/422 + errors
  | "rateLimited" // 429: too many requests (login/register attempts are limited)
  | "server" // 5xx
  | "unknown";

function kindFromStatus(status: number, hasFieldErrors: boolean): ApiErrorKind {
  if (status === 0) return "network";
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 404) return "notFound";
  if (status === 409) return "conflict";
  if (status === 422 || (status === 400 && hasFieldErrors)) return "validation";
  if (status === 429) return "rateLimited";
  if (status >= 500) return "server";
  return "unknown";
}

const DEFAULT_MESSAGES: Partial<Record<ApiErrorKind, string>> = {
  network: "API'ye ulaşılamıyor",
  unauthorized: "Oturumunuzun süresi doldu; lütfen yeniden giriş yapın",
  forbidden: "Bu işlem için yetkiniz yok",
  notFound: "Aradığınız kayıt bulunamadı",
  conflict: "İşlem, kaydın güncel durumuyla çakışıyor",
  validation: "Bir ya da daha fazla alan geçersiz",
  rateLimited: "Çok fazla deneme yapıldı; lütfen biraz bekleyip yeniden deneyin",
  server: "Sunucuda bir hata oluştu; lütfen biraz sonra yeniden deneyin",
};

export class ApiError extends Error {
  /** HTTP status code; 0 = network error. */
  readonly status: number;
  readonly kind: ApiErrorKind;
  readonly problem: ProblemDetails | null;
  /** Field name (camelCase) -> that field's error messages (one string). Forms use it directly. */
  readonly fieldErrors: Record<string, string>;

  constructor(status: number, problem: ProblemDetails | null, fallbackMessage?: string) {
    const fieldErrors = flattenFieldErrors(problem?.errors);
    const kind = kindFromStatus(status, Object.keys(fieldErrors).length > 0);
    // `detail` is the Turkish explanation the API writes for the user. `title`, however,
    // may be the framework's English status name ("Not Found", "Unauthorized");
    // that is why the per-kind Turkish default comes before it.
    super(
      problem?.detail ||
        fallbackMessage ||
        DEFAULT_MESSAGES[kind] ||
        problem?.title ||
        `İstek başarısız oldu (HTTP ${status})`,
    );
    this.name = "ApiError";
    this.status = status;
    this.kind = kind;
    this.problem = problem;
    this.fieldErrors = fieldErrors;
  }

  get code(): string | undefined {
    return this.problem?.code;
  }
}

/** { "Email": ["a", "b"] } -> { email: "a b" }. .NET field names may arrive in PascalCase. */
function flattenFieldErrors(errors: ProblemDetails["errors"]): Record<string, string> {
  const out: Record<string, string> = {};
  if (!errors || typeof errors !== "object") return out;
  for (const [key, messages] of Object.entries(errors)) {
    const text = (Array.isArray(messages) ? messages : [messages]).filter(Boolean).join(" ");
    if (!text) continue;
    // For paths like "Passengers[0].FullName" only the first letter is lowercased.
    out[key.charAt(0).toLowerCase() + key.slice(1)] = text;
  }
  return out;
}

/** Converts an unsuccessful response to an ApiError; if the body is not ProblemDetails the generic message stays. */
export async function errorFromResponse(res: Response): Promise<ApiError> {
  let problem: ProblemDetails | null = null;
  try {
    const body: unknown = await res.json();
    if (body && typeof body === "object") problem = body as ProblemDetails;
  } catch {
    // no body or not JSON
  }
  return new ApiError(res.status, problem);
}

export function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === "AbortError";
}

export function isNetworkError(err: unknown): boolean {
  return err instanceof ApiError && err.kind === "network";
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : "Beklenmeyen bir hata oluştu";
}

/**
 * Distributes an error over a form: errors of the fields the form knows go into `fields`
 * (shown under the field), the rest into `message` (the form's general notice).
 *
 *  - Validation error with every field present in the form: the general notice is the
 *    server's short summary ("Bir ya da daha fazla alan geçersiz.").
 *  - Field errors with no counterpart in the form are not lost; they are appended to the general notice.
 *  - For other errors (401, 409, 429, network...) only the general notice is filled.
 */
export function toFormErrors<K extends string>(
  err: unknown,
  fields: readonly K[],
): { fields: Partial<Record<K, string>>; message: string } {
  const out: Partial<Record<K, string>> = {};
  if (!(err instanceof ApiError) || err.kind !== "validation") {
    return { fields: out, message: errorMessage(err) };
  }
  const unmapped: string[] = [];
  for (const [key, text] of Object.entries(err.fieldErrors)) {
    if ((fields as readonly string[]).includes(key)) out[key as K] = text;
    else unmapped.push(text);
  }
  return { fields: out, message: [err.message, ...unmapped].join(" ") };
}
