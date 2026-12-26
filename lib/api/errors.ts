/**
 * API hatalarının arayüzdeki tek tipi. Sunucu hataları RFC 9457
 * `ProblemDetails` biçiminde gelir; ağ hataları (API kapalı, CORS, zaman
 * aşımı) da aynı sınıfa çevrilir ki sayfalar tek bir `catch` yazsın.
 */

/** ASP.NET Core'un döndürdüğü ProblemDetails gövdesi. */
export type ProblemDetails = {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  traceId?: string;
  /** Doğrulama hataları (ValidationProblemDetails): alan adı -> mesajlar. */
  errors?: Record<string, string[]>;
  /** Sunucunun eklediği hata kodu, ör. "auth.invalid_credentials", "validation.failed", "trip.not_found". */
  code?: string;
};

export type ApiErrorKind =
  | "network" // API'ye hiç ulaşılamadı
  | "unauthorized" // 401: oturum yok ya da yenilenemedi
  | "forbidden" // 403: rol yetmiyor
  | "notFound" // 404
  | "conflict" // 409: ör. koltuk başkası tarafından alındı
  | "validation" // 400/422 + errors
  | "rateLimited" // 429: çok sık istek (giriş/kayıt denemeleri sınırlıdır)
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
  /** HTTP durum kodu; 0 = ağ hatası. */
  readonly status: number;
  readonly kind: ApiErrorKind;
  readonly problem: ProblemDetails | null;
  /** Alan adı (camelCase) -> o alanın hata mesajları (tek metin). Formlar doğrudan kullanır. */
  readonly fieldErrors: Record<string, string>;

  constructor(status: number, problem: ProblemDetails | null, fallbackMessage?: string) {
    const fieldErrors = flattenFieldErrors(problem?.errors);
    const kind = kindFromStatus(status, Object.keys(fieldErrors).length > 0);
    // `detail` API'nin kullanıcıya yazdığı Türkçe açıklamadır. `title` ise
    // çerçevenin İngilizce durum adı olabilir ("Not Found", "Unauthorized");
    // bu yüzden türe göre Türkçe varsayılan ondan önce gelir.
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

/** { "Email": ["a", "b"] } -> { email: "a b" }. .NET alan adları PascalCase gelebilir. */
function flattenFieldErrors(errors: ProblemDetails["errors"]): Record<string, string> {
  const out: Record<string, string> = {};
  if (!errors || typeof errors !== "object") return out;
  for (const [key, messages] of Object.entries(errors)) {
    const text = (Array.isArray(messages) ? messages : [messages]).filter(Boolean).join(" ");
    if (!text) continue;
    // "Passengers[0].FullName" gibi yollarda yalnızca ilk harf küçültülür.
    out[key.charAt(0).toLowerCase() + key.slice(1)] = text;
  }
  return out;
}

/** Başarısız bir yanıtı ApiError'a çevirir; gövde ProblemDetails değilse genel mesaj kalır. */
export async function errorFromResponse(res: Response): Promise<ApiError> {
  let problem: ProblemDetails | null = null;
  try {
    const body: unknown = await res.json();
    if (body && typeof body === "object") problem = body as ProblemDetails;
  } catch {
    // gövde yok ya da JSON değil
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
 * Bir hatayı forma dağıtır: formun tanıdığı alanların hataları `fields` içinde
 * (alan altına yazılır), gerisi `message` içinde (formun genel uyarısı).
 *
 *  - Doğrulama hatası ve tüm alanlar formda varsa: genel uyarı sunucunun kısa
 *    özetidir ("Bir ya da daha fazla alan geçersiz.").
 *  - Formda karşılığı olmayan alan hataları kaybolmaz; genel uyarıya eklenir.
 *  - Diğer hatalarda (401, 409, 429, ağ...) yalnızca genel uyarı dolar.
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
