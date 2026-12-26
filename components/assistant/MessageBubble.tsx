import type { ReactNode } from "react";
import { Icon } from "@/components/ui";
import type { AssistantMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/format";
import { DraftReservationCard } from "./DraftReservationCard";
import { SourceList } from "./SourceList";
import { ToolCallIndicator } from "./ToolCallIndicator";

/**
 * Tek sohbet mesajı. Asistan mesajında sırayla şunlar için yer vardır:
 * araç çağrıları (metnin üstünde), metin, kaynaklar ve taslak rezervasyon kartı.
 */
export function MessageBubble({
  message,
  draftActions,
}: {
  message: AssistantMessage;
  /** Taslak kartının düğmeleri; dalga 3'te onay/vazgeç mantığı buradan bağlanır. */
  draftActions?: ReactNode;
}) {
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
        {message.toolCalls?.map((call, index) => (
          <ToolCallIndicator key={`${call.name}-${index}`} call={call} />
        ))}
        {message.content && (
          <div
            className={cn(
              "rounded-xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap",
              isUser
                ? "rounded-tr-sm bg-route text-route-fg"
                : "rounded-tl-sm border border-line bg-surface",
            )}
          >
            {message.content}
          </div>
        )}
        {message.sources && message.sources.length > 0 && <SourceList sources={message.sources} />}
        {message.draft && <DraftReservationCard draft={message.draft} actions={draftActions} />}
        <time dateTime={message.createdAt} className="font-mono text-[0.7rem] text-muted">
          {formatTime(message.createdAt)}
        </time>
      </div>
    </li>
  );
}
