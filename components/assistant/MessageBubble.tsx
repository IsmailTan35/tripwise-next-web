import { Fragment, type ReactNode } from "react";
import { Badge, Icon } from "@/components/ui";
import type { AssistantDraft, AssistantRouting, Source, ToolCall } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/format";
import { DraftReservationCard } from "./DraftReservationCard";
import { SourceList } from "./SourceList";
import { ToolCallIndicator } from "./ToolCallIndicator";

/** Sohbet ekranındaki bir mesaj (API mesajı ya da henüz gönderilmekte olan yerel mesaj). */
export type ChatItem = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  toolCalls: ToolCall[];
  sources: Source[];
  drafts: AssistantDraft[];
  routing: AssistantRouting | null;
  guardrails: string[];
  /** Yalnızca bu oturumda alınan cevaplarda: modelin toplam cevap süresi. */
  latencyMs?: number;
  /** Kullanıcı mesajı için: cevap alınamadı (iptal, zaman aşımı, hata). */
  undelivered?: boolean;
};

const GUARDRAIL_LABELS: Record<string, string> = {
  card_data_redacted: "Kart bilgisi gizlendi",
  false_completion_claim: "Asistan işlemi tamamlamadı: onay ve ödeme sizdedir",
  prompt_leak: "Sistem yönergesi gizli tutuldu",
};

/**
 * Modelin yazdığı metni güvenli biçimde gösterir. Yerel model çoğu zaman
 * `**kalın**` yazar; yalnızca bu işaret biçimlendirilir. HTML olarak
 * yorumlanan hiçbir şey yoktur (React metni kaçışlar) ve metindeki adresler
 * bağlantıya çevrilmez: asistanın metni hiçbir eylemi tetikleyemez.
 */
function RichText({ text }: { text: string }): ReactNode {
  return text.split(/(\*\*[^*\n]+\*\*)/g).map((part, index) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
      <strong key={index}>{part.slice(2, -2)}</strong>
    ) : (
      <Fragment key={index}>{part}</Fragment>
    ),
  );
}

/**
 * Tek sohbet mesajı. Asistan mesajında sırayla: araç çağrıları (metnin
 * üstünde), metin, kaynaklar, taslak onay kartları ve model bilgisi.
 */
export function MessageBubble({ message }: { message: ChatItem }) {
  const isUser = message.role === "user";
  return (
    <li className={cn("flex gap-3", isUser && "flex-row-reverse")}>
      <span
        aria-hidden="true"
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-full",
          isUser ? "bg-raised text-fg" : "bg-accent text-accent-fg",
        )}
      >
        <Icon name={isUser ? "user" : "sparkle"} size={16} />
      </span>
      <div className={cn("flex max-w-[min(36rem,85%)] min-w-0 flex-col gap-2", isUser && "items-end")}>
        <span className="sr-only">{isUser ? "Siz" : "Asistan"}:</span>
        {message.toolCalls.map((call, index) => (
          <ToolCallIndicator key={`${call.name}-${index}`} call={call} />
        ))}
        {message.content && (
          <div
            className={cn(
              "rounded-xl px-3.5 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap",
              isUser
                ? "rounded-tr-sm bg-route text-route-fg"
                : "rounded-tl-sm border border-line bg-surface",
              message.undelivered && "opacity-60",
            )}
          >
            <RichText text={message.content} />
          </div>
        )}
        {message.guardrails.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {message.guardrails.map((guardrail) => (
              <Badge key={guardrail} tone="warn" icon="lock">
                {GUARDRAIL_LABELS[guardrail] ?? guardrail}
              </Badge>
            ))}
          </div>
        )}
        {message.sources.length > 0 && <SourceList sources={message.sources} />}
        {message.drafts.map((draft) => (
          <DraftReservationCard key={draft.draftId} draft={draft} />
        ))}
        <p className="flex flex-wrap items-center gap-x-2 font-mono text-[0.7rem] text-muted">
          <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
          {message.undelivered && <span>· cevap alınamadı</span>}
          {message.routing && (
            <span title={message.routing.reason}>
              · {message.routing.tier} · {message.routing.model}
            </span>
          )}
          {message.latencyMs !== undefined && (
            <span>· {(message.latencyMs / 1000).toFixed(1).replace(".", ",")} sn</span>
          )}
        </p>
      </div>
    </li>
  );
}
