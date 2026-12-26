"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button, ErrorState, Icon, Notice, Skeleton, Spinner, type NoticeTone } from "@/components/ui";
import {
  ApiError,
  ASSISTANT_ERROR,
  ASSISTANT_TIMEOUT_SECONDS,
  errorMessage,
  getConversation,
  isAbortError,
  sendChatMessage,
  type AssistantMessage,
} from "@/lib/api";
import { useApiQuery } from "@/lib/hooks/useApiQuery";
import { useNowSeconds } from "@/lib/hooks/useNow";
import { Composer } from "./Composer";
import { MessageBubble, type ChatItem } from "./MessageBubble";

/**
 * The browser's wait limit (see ASSISTANT_TIMEOUT_SECONDS). When it runs out
 * the browser stops waiting and tells the user what happened; the request on
 * the server side may not be affected by this.
 */
const CLIENT_TIMEOUT_MS = ASSISTANT_TIMEOUT_SECONDS * 1000;

const CONVERSATION_PARAM = "c";

const SUGGESTIONS = [
  "Yarın akşam İzmir'den Ankara'ya 500 TL altı sefer var mı?",
  "Poyraz Turizm'de kalkışa 3 saat kala iptal edersem ne kadar iade alırım?",
  "Ege Yıldızı'nda bagaj hakkım kaç kilo?",
  "Rezervasyonlarımı göster",
];

type Failure = { tone: NoticeTone; title: string; detail: string; canRetry: boolean };

function describeFailure(err: unknown, reason: "user" | "timeout" | null): Failure {
  if (reason === "user") {
    return {
      tone: "info",
      title: "İsteği iptal ettiniz",
      detail:
        "Asistan cevabı arka planda tamamlamış olabilir; mesajı yeniden gönderebilir ya da başka bir şey sorabilirsiniz.",
      canRetry: true,
    };
  }
  if (reason === "timeout") {
    return {
      tone: "warn",
      title: "Asistan zamanında cevap veremedi",
      detail: `${ASSISTANT_TIMEOUT_SECONDS} saniye beklendi. Asistan bu bilgisayarda çalışan yerel bir model kullanır; model başka bir işle meşgul olabilir. Biraz sonra yeniden deneyin.`,
      canRetry: true,
    };
  }
  const code = err instanceof ApiError ? err.code : undefined;
  if (code === ASSISTANT_ERROR.unavailable) {
    return {
      tone: "warn",
      title: "Model şu an yanıt vermedi",
      detail:
        "Yerel model sunucusu meşgul ya da cevabı zamanında üretemedi; mesajınız işlenmedi. Aynı mesajı yeniden gönderebilirsiniz. Sefer arama ve biletleriniz bundan etkilenmez.",
      canRetry: true,
    };
  }
  if (code === ASSISTANT_ERROR.busy) {
    return {
      tone: "info",
      title: "Önceki mesajınız hâlâ işleniyor",
      detail: "Asistan bu konuşmadaki bir önceki mesajı bitirmedi. Birkaç saniye sonra yeniden deneyin.",
      canRetry: true,
    };
  }
  if (code === ASSISTANT_ERROR.conversationNotFound) {
    return {
      tone: "danger",
      title: "Konuşma bulunamadı",
      detail: "Bu konuşma silinmiş ya da size ait değil. Yeni bir sohbet başlatın.",
      canRetry: false,
    };
  }
  return {
    tone: "danger",
    title: "Mesaj gönderilemedi",
    detail: errorMessage(err),
    canRetry: !(err instanceof ApiError) || err.kind !== "validation",
  };
}

function fromApiMessage(message: AssistantMessage): ChatItem {
  return {
    id: message.id,
    role: message.role,
    content: message.content,
    createdAt: message.createdAt,
    toolCalls: message.toolCalls,
    sources: message.sources,
    drafts: message.drafts,
    routing: message.routing,
    guardrails: message.guardrails,
  };
}

let localId = 0;

/** Called from an event handler; the clock is not read in the component body. */
const nowMs = () => Date.now();

function localUserItem(content: string): ChatItem {
  return {
    id: `local-${++localId}`,
    role: "user",
    content,
    createdAt: new Date().toISOString(),
    toolCalls: [],
    sources: [],
    drafts: [],
    routing: null,
    guardrails: [],
  };
}

/** The bubble shown while waiting for an answer: elapsed time and an explanation of what is going on. */
function PendingBubble({ startedAt }: { startedAt: number }) {
  const now = useNowSeconds();
  const elapsed = now === null ? 0 : Math.max(0, now - Math.floor(startedAt / 1000));
  return (
    <li className="flex gap-3" role="status" aria-live="polite">
      <span
        aria-hidden="true"
        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-accent-fg"
      >
        <Icon name="sparkle" size={16} />
      </span>
      <div className="flex min-w-0 flex-col gap-1 rounded-xl rounded-tl-sm border border-line bg-surface px-3.5 py-2.5 text-sm">
        <p className="flex items-center gap-2 font-semibold">
          <Spinner size={14} />
          Asistan çalışıyor
          <span className="font-mono text-xs font-normal text-muted tabular-nums">{elapsed} sn</span>
        </p>
        <p className="text-xs text-muted">
          {elapsed < 15
            ? "Sorunuz yerel modele gönderildi; araçlar (sefer arama, politika belgeleri) çağrılıyor."
            : "Yerel model cevabı hazırlıyor. Araç çağrısı içeren cevaplar birkaç dakika sürebilir; isterseniz iptal edebilirsiniz."}
        </p>
      </div>
    </li>
  );
}

/**
 * Assistant chat: `POST /api/assistant/chat` and the conversation history.
 *
 * The conversation id lives in the URL (`?c=`): when the page is reloaded or the
 * link is reopened, the history comes from `GET /api/assistant/conversations/{id}`.
 * Each answer is shown with the tool calls made, the policy sources and, if any,
 * the draft confirmation card.
 */
export function AssistantChat() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // The conversation whose history is loaded: the one in the URL when the page opens. The messages
  // of a new conversation started in this session are already in the local list; no history is requested for it.
  const [historyId, setHistoryId] = useState(() => searchParams.get(CONVERSATION_PARAM));
  const [conversationId, setConversationId] = useState(historyId);
  const [localItems, setLocalItems] = useState<ChatItem[]>([]);
  const [pendingSince, setPendingSince] = useState<number | null>(null);
  const [failure, setFailure] = useState<(Failure & { text: string }) | null>(null);

  const history = useApiQuery(historyId ? `conversation:${historyId}` : null, (signal) =>
    getConversation(historyId!, signal),
  );

  const controllerRef = useRef<AbortController | null>(null);
  const abortReason = useRef<"user" | "timeout" | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const items = useMemo(
    () => [...(history.data?.messages.map(fromApiMessage) ?? []), ...localItems],
    [history.data, localItems],
  );

  // Keep the new message and the waiting state in view.
  useEffect(() => {
    if (items.length === 0 && pendingSince === null) return;
    bottomRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [items.length, pendingSince, failure]);

  // The pending request is aborted when leaving the page.
  useEffect(() => () => controllerRef.current?.abort(), []);

  const busy = pendingSince !== null;

  const send = async (text: string) => {
    if (controllerRef.current) return;
    const userItem = localUserItem(text);
    setLocalItems((prev) => [...prev, userItem]);
    setFailure(null);

    const controller = new AbortController();
    controllerRef.current = controller;
    abortReason.current = null;
    const timer = setTimeout(() => {
      abortReason.current = "timeout";
      controller.abort();
    }, CLIENT_TIMEOUT_MS);
    setPendingSince(nowMs());

    try {
      const response = await sendChatMessage(
        { conversationId: conversationId ?? undefined, message: text },
        controller.signal,
      );
      if (response.conversationId !== conversationId) {
        setConversationId(response.conversationId);
        router.replace(`/assistant?${CONVERSATION_PARAM}=${response.conversationId}`, {
          scroll: false,
        });
      }
      setLocalItems((prev) => [
        ...prev,
        {
          id: response.messageId,
          role: "assistant",
          content: response.answer,
          createdAt: new Date().toISOString(),
          toolCalls: response.toolCalls,
          sources: response.sources,
          drafts: response.drafts,
          routing: response.routing,
          guardrails: response.guardrails,
          latencyMs: response.usage.latencyMs,
        },
      ]);
    } catch (err) {
      const reason = isAbortError(err) ? (abortReason.current ?? "user") : null;
      setLocalItems((prev) =>
        prev.map((item) => (item.id === userItem.id ? { ...item, undelivered: true } : item)),
      );
      setFailure({ ...describeFailure(err, reason), text });
    } finally {
      clearTimeout(timer);
      controllerRef.current = null;
      setPendingSince(null);
    }
  };

  const cancel = () => {
    abortReason.current = "user";
    controllerRef.current?.abort();
  };

  const startNew = () => {
    cancel();
    setHistoryId(null);
    setConversationId(null);
    setLocalItems([]);
    setFailure(null);
    router.replace("/assistant", { scroll: false });
  };

  const retry = () => {
    if (!failure) return;
    const { text } = failure;
    // The unanswered copy is removed from the list; the resend is added as a new message.
    setLocalItems((prev) => prev.filter((item) => !(item.undelivered && item.content === text)));
    void send(text);
  };

  const historyMissing =
    history.error instanceof ApiError && history.error.kind === "notFound";

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4">
      <header className="flex flex-wrap items-center gap-3 border-b border-line py-5">
        <div className="min-w-0 flex-1">
          <p className="font-mono text-xs tracking-widest text-route uppercase">Asistan</p>
          <h1 className="font-display text-2xl font-bold tracking-tight">Seyahat asistanı</h1>
          <p className="mt-1 text-sm text-muted">
            Sefer arar, boş koltukları listeler, firma politikalarını kaynak göstererek yanıtlar.
            Ödeme alamaz; rezervasyonu siz onaylarsınız.
          </p>
        </div>
        {(items.length > 0 || historyId) && (
          <Button icon="plus" onClick={startNew}>
            Yeni sohbet
          </Button>
        )}
      </header>

      <div className="flex flex-1 flex-col py-6">
        {history.error && !history.data ? (
          historyMissing ? (
            <Notice
              tone="danger"
              title="Konuşma bulunamadı"
              action={
                <Button size="sm" icon="plus" onClick={startNew}>
                  Yeni sohbet başlat
                </Button>
              }
            >
              Bu konuşma size ait değil ya da bağlantı hatalı.
            </Notice>
          ) : (
            <ErrorState error={history.error} onRetry={history.reload} />
          )
        ) : historyId && !history.data ? (
          <div role="status" aria-label="Konuşma yükleniyor" className="flex flex-col gap-4">
            <Skeleton className="ml-auto h-10 w-2/3" />
            <Skeleton className="h-24 w-3/4" />
            <Skeleton className="ml-auto h-10 w-1/2" />
          </div>
        ) : items.length === 0 && !busy ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 py-8 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-accent-soft text-accent">
              <Icon name="sparkle" size={22} />
            </span>
            <div>
              <h2 className="font-display text-lg font-semibold">Nasıl yardımcı olabilirim?</h2>
              <p className="mt-1 max-w-md text-sm text-muted">
                Asistan bu bilgisayarda çalışan yerel bir modeldir; bir cevap birkaç saniyeden birkaç
                dakikaya kadar sürebilir. Örnek sorulardan biriyle başlayabilirsiniz:
              </p>
            </div>
            <ul className="flex max-w-xl flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((suggestion) => (
                <li key={suggestion}>
                  <button
                    type="button"
                    onClick={() => void send(suggestion)}
                    className="rounded-full border border-line bg-surface px-3 py-1.5 text-left text-sm transition-colors hover:border-route"
                  >
                    {suggestion}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <ol aria-label="Konuşma" className="flex flex-col gap-5">
            {items.map((item) => (
              <MessageBubble key={item.id} message={item} />
            ))}
            {pendingSince !== null && <PendingBubble startedAt={pendingSince} />}
          </ol>
        )}

        {failure && !busy && (
          <Notice
            tone={failure.tone}
            title={failure.title}
            className="mt-5"
            action={
              failure.canRetry ? (
                <Button size="sm" icon="refresh" onClick={retry}>
                  Yeniden gönder
                </Button>
              ) : (
                <Button size="sm" icon="plus" onClick={startNew}>
                  Yeni sohbet başlat
                </Button>
              )
            }
          >
            {failure.detail}
          </Notice>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="sticky bottom-0 border-t border-line bg-bg py-4">
        <Composer onSend={(text) => void send(text)} onCancel={cancel} busy={busy} />
      </div>
    </div>
  );
}
