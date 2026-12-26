"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui";
import { CONTROL_CLASS } from "@/components/ui/Field";
import { cn } from "@/lib/cn";

/** Mesaj girdisi: Enter gönderir, Shift+Enter satır atlar. */
export function Composer({
  onSend,
  disabled = false,
  placeholder = "Asistana bir şey sorun…",
}: {
  onSend?: (text: string) => void;
  disabled?: boolean;
  placeholder?: string;
}) {
  const [text, setText] = useState("");

  const submit = () => {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSend?.(trimmed);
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
          disabled={disabled}
          placeholder={placeholder}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          className={cn(CONTROL_CLASS, "field-sizing-content max-h-40 min-h-11 resize-none py-2.5")}
        />
      </label>
      <Button
        type="submit"
        variant="primary"
        icon="send"
        disabled={disabled || !text.trim()}
        className="h-11"
      >
        Gönder
      </Button>
    </form>
  );
}
