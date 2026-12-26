import { Icon, Spinner } from "@/components/ui";
import type { ToolCall, ToolName } from "@/lib/api";

const TOOL_LABELS: Record<ToolName, string> = {
  search_trips: "Sefer arandı",
  list_seats: "Boş koltuklar listelendi",
  create_reservation_draft: "Taslak rezervasyon oluşturuldu",
  search_policies: "Politika belgelerinde arandı",
  get_my_reservations: "Rezervasyonlarınız getirildi",
};

function formatArgument(value: unknown): string {
  return Array.isArray(value) ? value.join(", ") : String(value);
}

/**
 * Asistanın yaptığı araç çağrısının göstergesi: hangi araç, hangi
 * parametrelerle, sonuç ne. Kullanıcı modelin ne yaptığını görsün diye
 * parametreler gizlenmez.
 */
export function ToolCallIndicator({ call }: { call: ToolCall }) {
  const args = Object.entries(call.arguments).filter(([, value]) => value !== null && value !== "");
  return (
    <div className="flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-dashed border-line bg-raised/50 px-2.5 py-1.5 text-xs text-muted">
      {call.status === "running" ? (
        <Spinner size={12} />
      ) : (
        <Icon
          name={call.status === "failed" ? "alert" : "wrench"}
          size={13}
          className={call.status === "failed" ? "text-danger" : "text-route"}
        />
      )}
      <span className="font-semibold text-fg">{TOOL_LABELS[call.name] ?? call.name}</span>
      <code className="font-mono text-[0.7rem]">{call.name}</code>
      {args.map(([key, value]) => (
        <span key={key} className="rounded-sm bg-surface px-1.5 py-0.5 font-mono text-[0.7rem]">
          {key}: {formatArgument(value)}
        </span>
      ))}
    </div>
  );
}
