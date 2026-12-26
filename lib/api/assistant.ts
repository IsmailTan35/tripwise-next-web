/**
 * Asistan uç noktaları: sohbet, konuşma geçmişi ve taslak onayı.
 *
 * GUARDRAIL: modelin ödeme yapan ya da rezervasyonu kesinleştiren bir aracı
 * yoktur. Asistan en fazla TASLAK oluşturur; taslak yapılandırılmış bir onay
 * kartı (`AssistantDraft`) olarak döner. Arayüz kartı bu alanlardan çizer ve
 * cevap METNİNDEN hiçbir eylem tetiklemez.
 */

import { api } from "./client";
import type {
  ConfirmReservationRequest,
  Reservation,
  ReservationTrip,
} from "./reservations";
import type { Dto, IsoDateTime, Money } from "./types";

/** ROADMAP bölüm 6'daki araç adları (değerlendirme setiyle ortak sözleşme). */
export type ToolName =
  | "search_trips"
  | "list_seats"
  | "create_reservation_draft"
  | "search_policies"
  | "get_my_reservations";

/** Asistanın bir cevabı üretirken yaptığı araç çağrısı. */
export type ToolCall = Omit<Dto<"AssistantToolCallDto">, "arguments"> & {
  /** Modelin gönderdiği parametreler, olduğu gibi (şemada `JsonElement`). */
  arguments: Record<string, unknown> | null;
};

/** Politika cevabının dayandığı belge bölümü. */
export type Source = Dto<"KnowledgeSource">;

/** Hangi model katmanının (fast / strong) neden seçildiği. */
export type AssistantRouting = Dto<"AssistantRoutingDto">;

export type AssistantUsage = Dto<"AssistantUsageDto">;

/* ------------------------------------------------------------------------------------------
 * ONAY KARTI VERİ BİÇİMİ (tek yer)
 *
 * Asistanın oluşturduğu taslak rezervasyonun yapılandırılmış hâli. Biçim yalnızca
 * burada tanımlıdır: kart bileşeni (`components/assistant/DraftReservationCard`)
 * ve sohbet görünümü bu tipi kullanır; API'deki alan adı ya da biçim değişirse
 * yalnızca `AssistantDraft` ve `draftsOf` güncellenir.
 *
 * Sözleşme (API: `AssistantDraftCardDto`): sohbet yanıtında ve konuşma
 * geçmişindeki asistan mesajlarında `drafts` dizisi. Taslak bir `Reservation`
 * kaydıdır (`source: "Assistant"`, `status: "Draft"`); `draftId` rezervasyon
 * kimliğidir. Onay `POST /api/assistant/drafts/{id}/confirm` ile yolcu
 * bilgileri gönderilerek yapılır, ödeme normal ödeme uç noktasından geçer.
 * ---------------------------------------------------------------------------------------- */

export type AssistantDraftSeat = {
  seatNumber: number;
  isWindow: boolean;
  isSingle: boolean;
  price: Money;
};

export type AssistantDraft = {
  /** Taslak rezervasyonun kimliği; `/checkout/{draftId}` akışı bununla sürer. */
  draftId: string;
  pnr: string;
  trip: ReservationTrip;
  seats: AssistantDraftSeat[];
  totalAmount: Money;
  currency: string;
  /** Koltukların tutulduğu son an (UTC). */
  expiresAt: IsoDateTime;
};

/**
 * Ham yanıttaki `drafts` alanını kart biçimine çevirir. Alan yoksa (asistanın
 * taslak aracı henüz yayında olmayan bir API sürümü) boş dizi döner; eksik
 * alanlı öğeler atılır ki bozuk bir kart çizilmesin.
 */
export function draftsOf(raw: { drafts?: unknown }): AssistantDraft[] {
  if (!Array.isArray(raw.drafts)) return [];
  return raw.drafts.filter(isAssistantDraft);
}

function isAssistantDraft(value: unknown): value is AssistantDraft {
  if (!value || typeof value !== "object") return false;
  const draft = value as Partial<AssistantDraft>;
  return (
    typeof draft.draftId === "string" &&
    typeof draft.expiresAt === "string" &&
    typeof draft.totalAmount === "number" &&
    Array.isArray(draft.seats) &&
    !!draft.trip &&
    typeof draft.trip === "object"
  );
}

/* ---------------------------------------------------------------------------------------- */

type WireChatResponse = Omit<Dto<"AssistantChatResponse">, "toolCalls"> & {
  toolCalls: ToolCall[];
  drafts?: unknown;
};

export type ChatResponse = Omit<WireChatResponse, "drafts"> & { drafts: AssistantDraft[] };

type WireMessage = Omit<Dto<"AssistantMessageDto">, "toolCalls" | "role"> & {
  role: "user" | "assistant";
  toolCalls: ToolCall[];
  drafts?: unknown;
};

/** Konuşma geçmişindeki bir mesaj. Araç çağrıları asistan mesajının parçasıdır. */
export type AssistantMessage = Omit<WireMessage, "drafts"> & { drafts: AssistantDraft[] };

export type Conversation = Omit<Dto<"AssistantConversationDto">, "messages"> & {
  messages: AssistantMessage[];
};

export type ChatRequest = {
  /** İlk mesajda boş; sunucu yeni konuşma açar. */
  conversationId?: string;
  message: string;
};

/** API'nin kabul ettiği en uzun mesaj (AssistantChatRequest doğrulayıcısı). */
export const CHAT_MESSAGE_MAX = 2000;

export const ASSISTANT_ERROR = {
  /** 409: bu konuşmada bir önceki mesaj hâlâ işleniyor. */
  busy: "assistant.conversation_busy",
  conversationNotFound: "assistant.conversation_not_found",
  /** 503: yerel model sunucusuna (Ollama) ulaşılamadı ya da zamanında cevap vermedi. */
  unavailable: "assistant.ai_unavailable",
  /** 404: taslak yok, başkasının ya da asistan kaynaklı değil. */
  draftNotFound: "assistant.draft_not_found",
} as const;

/**
 * Asistana mesaj gönderir. Yerel model 5-80 saniyede cevap verir; `signal`
 * ile istek iptal edilebilir (iptal yalnızca tarayıcıdaki beklemeyi keser,
 * sunucu cevabı üretip konuşmaya yazmış olabilir).
 */
export async function sendChatMessage(
  body: ChatRequest,
  signal?: AbortSignal,
): Promise<ChatResponse> {
  const raw = await api.post<WireChatResponse>("/api/assistant/chat", body, { signal });
  return { ...raw, drafts: draftsOf(raw) };
}

export async function getConversation(id: string, signal?: AbortSignal): Promise<Conversation> {
  const raw = await api.get<Omit<Conversation, "messages"> & { messages: WireMessage[] }>(
    `/api/assistant/conversations/${encodeURIComponent(id)}`,
    { signal },
  );
  return {
    ...raw,
    messages: raw.messages.map((message) => ({ ...message, drafts: draftsOf(message) })),
  };
}

/**
 * Asistan taslağını KULLANICI onaylar (model bunu yapamaz: araç değil, ayrı
 * uç nokta). Yolcu bilgileri yazılır ve rezervasyon "ödeme bekliyor" olur;
 * ödeme normal `payReservation` akışından geçer.
 */
export function confirmAssistantDraft(
  draftId: string,
  body: ConfirmReservationRequest,
): Promise<Reservation> {
  return api.post<Reservation>(
    `/api/assistant/drafts/${encodeURIComponent(draftId)}/confirm`,
    body,
  );
}

export type KnowledgeAnswer = Dto<"KnowledgeAnswer">;

/** Asistan olmadan, doğrudan politika belgelerine soru (RAG). */
export function askKnowledge(
  body: { question: string; company?: string },
  signal?: AbortSignal,
): Promise<KnowledgeAnswer> {
  return api.post<KnowledgeAnswer>("/api/knowledge/ask", body, { signal });
}
