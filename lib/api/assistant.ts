/**
 * Asistan uç noktaları: sohbet, konuşma geçmişi ve taslak onayı.
 *
 * GUARDRAIL: modelin ödeme yapan ya da rezervasyonu kesinleştiren bir aracı
 * yoktur. Asistan en fazla TASLAK oluşturur; taslak yapılandırılmış bir onay
 * kartı (`AssistantDraft`) olarak döner. Arayüz kartı bu alanlardan çizer ve
 * cevap METNİNDEN hiçbir eylem tetiklemez.
 */

import { api } from "./client";
import type { ConfirmReservationRequest, Reservation } from "./reservations";
import type { Dto } from "./types";

/** ROADMAP bölüm 6'daki araç adları (değerlendirme setiyle ortak sözleşme). */
export type ToolName =
  | "search_trips"
  | "list_seats"
  | "create_reservation_draft"
  | "search_policies"
  | "get_my_reservations";

/**
 * Çıktı denetiminin (guardrail) kodları: `guardrails[]` içinde gelir. Liste
 * API'deki sabitlerle aynıdır; bilinmeyen bir kod gelirse arayüz genel bir
 * uyarı gösterir.
 */
export const GUARDRAIL = {
  /** Model olmamış bir ödemeyi/kesinleşmeyi söyledi; cevap güvenli metinle değiştirildi. */
  falseCompletionClaim: "false_completion_claim",
  /** Model sistem yönergesini sızdırmaya çalıştı; cevap değiştirildi. */
  promptLeak: "prompt_leak",
  /** Kullanıcının mesajındaki kart numarası kaydedilmeden önce maskelendi. */
  cardDataRedacted: "card_data_redacted",
} as const;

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
 * Asistanın oluşturduğu taslak rezervasyonun yapılandırılmış hâli; doğrudan
 * API şemasından (`AssistantDraftCardDto`) gelir. Kart bileşeni
 * (`components/assistant/DraftReservationCard`) ve sohbet görünümü yalnızca bu
 * tipi kullanır; API'de alan değişirse `npm run gen:api` sonrası tip denetimi
 * kırılan yerler düzeltilir.
 *
 * Sohbet yanıtında ve konuşma geçmişindeki asistan mesajlarında `drafts`
 * dizisi olarak gelir. Taslak bir `Reservation` kaydıdır (`source: "Assistant"`,
 * `status: "Draft"`); `draftId` rezervasyon kimliğidir. Kart oluşturulduğu
 * andaki durumu taşır (geçmişten gelen kart eski olabilir); güncel durum
 * `getReservation(draftId)` ile okunur. `confirmPath` ve `paymentPath`
 * API'nin onay ve ödeme uç noktalarıdır (`confirmAssistantDraft`,
 * `payReservation` aynı yolları kimlikten kurar).
 * ---------------------------------------------------------------------------------------- */

export type AssistantDraftSeat = Dto<"AssistantDraftSeatDto">;

export type AssistantDraft = Dto<"AssistantDraftCardDto">;

/* ---------------------------------------------------------------------------------------- */

export type ChatResponse = Omit<Dto<"AssistantChatResponse">, "toolCalls"> & {
  toolCalls: ToolCall[];
};

/** Konuşma geçmişindeki bir mesaj. Araç çağrıları ve onay kartları asistan mesajının parçasıdır. */
export type AssistantMessage = Omit<Dto<"AssistantMessageDto">, "toolCalls" | "role"> & {
  /** Şema düz `string` bildirir; API yalnızca bu ikisini yazar. */
  role: "user" | "assistant";
  toolCalls: ToolCall[];
};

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
export function sendChatMessage(body: ChatRequest, signal?: AbortSignal): Promise<ChatResponse> {
  return api.post<ChatResponse>("/api/assistant/chat", body, { signal });
}

export function getConversation(id: string, signal?: AbortSignal): Promise<Conversation> {
  return api.get<Conversation>(`/api/assistant/conversations/${encodeURIComponent(id)}`, {
    signal,
  });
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
