import Link from "next/link";
import { Icon } from "@/components/ui";
import { TIME_WINDOWS, type ToolCall, type ToolName } from "@/lib/api";
import { isIsoDay } from "@/lib/format";
import { tripsHref } from "@/components/trips/search-params";

const TOOL_LABELS: Record<ToolName, string> = {
  search_trips: "Sefer arandı",
  list_seats: "Boş koltuklar listelendi",
  create_reservation_draft: "Taslak rezervasyon oluşturuldu",
  search_policies: "Politika belgelerinde arandı",
  get_my_reservations: "Rezervasyonlarınız getirildi",
};

function formatArgument(value: unknown): string {
  if (Array.isArray(value)) return value.join(", ");
  if (value !== null && typeof value === "object") return JSON.stringify(value);
  return String(value);
}

const text = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim() ? value.trim() : undefined;

/**
 * Builds an in-app link from a tool call. The response does not carry trip ids
 * in structured form; the link is built from the tool's PARAMETERS, not from the
 * model's TEXT: a search opens on the results page with the same filters,
 * a seat list goes to that trip's seat map.
 */
export function toolCallLink(call: ToolCall): { href: string; label: string } | null {
  if (!call.succeeded || !call.arguments) return null;
  const args = call.arguments;

  if (call.name === "search_trips") {
    const origin = text(args.origin_city);
    const destination = text(args.destination_city);
    const date = text(args.date);
    if (!origin || !destination || !isIsoDay(date)) return null;
    const maxPrice = Number(args.max_price);
    return {
      label: "Bu seferleri listede aç",
      href: tripsHref({
        origin,
        destination,
        date,
        timeWindow: TIME_WINDOWS.find((w) => w.value === args.time_window)?.value,
        maxPrice: Number.isFinite(maxPrice) && maxPrice > 0 ? maxPrice : undefined,
        company: text(args.company),
      }),
    };
  }

  if (call.name === "list_seats" || call.name === "create_reservation_draft") {
    const tripId = text(args.trip_id);
    if (!tripId) return null;
    return { label: "Koltuk haritasını aç", href: `/trips/${encodeURIComponent(tripId)}` };
  }

  return null;
}

/**
 * A tool call the assistant made: which tool, with which parameters, and a
 * one-line summary of the result. The parameters are not hidden so the user
 * can see what the model did.
 */
export function ToolCallIndicator({ call }: { call: ToolCall }) {
  const args = Object.entries(call.arguments ?? {}).filter(
    ([, value]) => value !== null && value !== undefined && value !== "",
  );
  const link = toolCallLink(call);
  return (
    <div className="flex max-w-full flex-col gap-1.5 rounded-md border border-dashed border-line bg-raised/50 px-2.5 py-2 text-xs text-muted">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <Icon
          name={call.succeeded ? "wrench" : "alert"}
          size={13}
          className={call.succeeded ? "text-route" : "text-danger"}
        />
        <span className="font-semibold text-fg">
          {TOOL_LABELS[call.name as ToolName] ?? "Araç çağrıldı"}
        </span>
        <code className="font-mono text-[0.7rem]">{call.name}</code>
        {!call.succeeded && <span className="font-semibold text-danger">başarısız</span>}
      </div>
      {args.length > 0 && (
        <ul aria-label="Parametreler" className="flex flex-wrap gap-1">
          {args.map(([key, value]) => (
            <li
              key={key}
              className="max-w-full rounded-sm bg-surface px-1.5 py-0.5 font-mono text-[0.7rem] break-words"
            >
              {key}: {formatArgument(value)}
            </li>
          ))}
        </ul>
      )}
      {(call.summary || link) && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {call.summary && <span>{call.summary}</span>}
          {link && (
            <Link
              href={link.href}
              className="inline-flex items-center gap-1 font-semibold text-route underline-offset-2 hover:underline"
            >
              {link.label}
              <Icon name="arrowRight" size={12} />
            </Link>
          )}
        </p>
      )}
    </div>
  );
}
