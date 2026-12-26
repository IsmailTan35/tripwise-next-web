"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui";
import { CONTROL_CLASS } from "@/components/ui/Field";
import { CHAT_MESSAGE_MAX } from "@/lib/api";
import { cn } from "@/lib/cn";

/**
 * Message input: Enter sends, Shift+Enter inserts a line break. While waiting for an answer
 * (`busy`) the send button turns into an "İptal" button; the typed text is kept.
 */
export function Composer({
  onSend,
  onCancel,
  busy = false,
  placeholder = "Asistana bir şey sorun…",
}: {
  onSend: (text: string) => void;
  /** Aborts the pending request. */
  onCancel?: () => void;
  busy?: boolean;
  placeholder?: string;
}) {
  const [text, setText] = useState("");

  const submit = () => {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    onSend(trimmed);
    setText("");
  };

  return (
    <form
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        submit();
      }}
      className="flex items-end gap-2"
    >
      <label className="min-w-0 flex-1">
        <span className="sr-only">Mesajınız</span>
        <textarea
          rows={1}
          value={text}
          maxLength={CHAT_MESSAGE_MAX}
          placeholder={placeholder}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // Do not send on Enter while composition input (IME) is in progress on a Turkish keyboard.
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
          className={cn(CONTROL_CLASS, "field-sizing-content max-h-40 min-h-11 resize-none py-2.5")}
        />
      </label>
      {busy ? (
        <Button type="button" icon="stop" onClick={onCancel} className="h-11">
          İptal
        </Button>
      ) : (
        <Button type="submit" variant="primary" icon="send" disabled={!text.trim()} className="h-11">
          Gönder
        </Button>
      )}
    </form>
  );
}
