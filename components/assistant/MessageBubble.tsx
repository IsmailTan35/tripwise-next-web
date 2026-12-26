import { Fragment, type ReactNode } from "react";
import { Icon, Notice } from "@/components/ui";
import {
  GUARDRAIL,
  type AssistantDraft,
  type AssistantRouting,
  type Source,
  type ToolCall,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/format";
import { DraftReservationCard } from "./DraftReservationCard";
import { SourceList } from "./SourceList";
import { ToolCallIndicator } from "./ToolCallIndicator";

/** A message on the chat screen (an API message or a local message still being sent). */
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
  /** Only on answers received in this session: the model's total response time. */
  latencyMs?: number;
  /** For a user message: no answer was received (abort, timeout, error). */
  undelivered?: boolean;
};

/**
 * Explanations shown when the output check (guardrail) kicks in. The text is
 * fixed in the UI: the warning is produced from the code in the API's `guardrails[]`
 * field, not from what the model wrote.
 */
const GUARDRAIL_MESSAGES: Record<string, string> = {
  [GUARDRAIL.falseCompletionClaim]:
    "Asistan, yapılmamış bir ödemeyi ya da kesinleşmemiş bir rezervasyonu olmuş gibi anlattı; cevabı düzeltildi. Hiçbir ödeme alınmadı ve bilet kesilmedi: onay ve ödeme yalnızca sizin adımlarınızla olur.",
  [GUARDRAIL.promptLeak]: "Asistanın cevabı iç yönergelerini içerdiği için değiştirildi.",
  [GUARDRAIL.cardDataRedacted]:
    "Mesajınızdaki kart bilgisi kaydedilmeden gizlendi. Asistana kart bilgisi yazmayın; ödeme yalnızca ödeme adımında yapılır.",
};

function GuardrailNotice({ guardrails }: { guardrails: string[] }) {
  return (
    <Notice tone="warn" title="Güvenlik denetimi devreye girdi" className="w-full text-sm">
      {guardrails.length === 1 ? (
        (GUARDRAIL_MESSAGES[guardrails[0]] ?? `Cevap bir güvenlik kuralına takıldı (${guardrails[0]}).`)
      ) : (
        <ul className="list-disc pl-4">
          {guardrails.map((guardrail) => (
            <li key={guardrail}>
              {GUARDRAIL_MESSAGES[guardrail] ?? `Cevap bir güvenlik kuralına takıldı (${guardrail}).`}
            </li>
          ))}
        </ul>
      )}
    </Notice>
  );
}

/**
 * Renders the text the model wrote safely. The local model often writes
 * `**bold**`; only this mark is formatted. Nothing is interpreted as HTML
 * (React escapes the text) and URLs in the text are not turned into
 * links: the assistant's text cannot trigger any action.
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
 * A single chat message. In an assistant message, in order: tool calls (above
 * the text), text, sources, draft confirmation cards and model info.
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
        {message.guardrails.length > 0 && <GuardrailNotice guardrails={message.guardrails} />}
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
