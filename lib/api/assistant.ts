/**
 * Asistan uç noktaları. Tipler ön taslaktır; sohbet mantığı dalga 3'te
 * `web-assistant-admin` oturumunda yazılacak ve bu dosya o oturuma aittir.
 * components/assistant altındaki görsel iskelet bu tiplerle çalışır.
 */

import { api } from "./client";
import type { Reservation } from "./reservations";
import type { TripSummary } from "./trips";
import type { IsoDateTime, Money } from "./types";

/** ROADMAP bölüm 6'daki araç adları (değerlendirme setiyle ortak sözleşme). */
export type ToolName =
  | "search_trips"
  | "list_seats"
  | "create_reservation_draft"
  | "search_policies"
  | "get_my_reservations";

export type ToolCall = {
  name: ToolName;
  /** Modelin araca verdiği parametreler. */
  arguments: Record<string, unknown>;
  status: "running" | "succeeded" | "failed";
};

/** RAG cevabının dayandığı parça. */
export type Source = {
  documentTitle: string;
  section: string;
  /** Firma kısa adı; genel belgelerde null. */
  company: string | null;
};

/** Asistanın oluşturduğu, kullanıcının onayını bekleyen taslak rezervasyon. */
export type ReservationDraft = {
  id: string;
  trip: TripSummary;
  seatNumbers: number[];
  totalPrice: Money;
  /** Koltukların tutulduğu son an. */
  expiresAt: IsoDateTime;
};

export type AssistantMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: IsoDateTime;
  toolCalls?: ToolCall[];
  sources?: Source[];
  draft?: ReservationDraft;
};

export type ChatRequest = {
  /** İlk mesajda boş; sunucu yeni konuşma açar. */
  conversationId?: string;
  message: string;
};

export type ChatResponse = {
  conversationId: string;
  message: AssistantMessage;
};

export type Conversation = {
  id: string;
  messages: AssistantMessage[];
};

export type KnowledgeAnswer = {
  answer: string;
  sources: Source[];
};

export function sendChatMessage(body: ChatRequest, signal?: AbortSignal): Promise<ChatResponse> {
  return api.post<ChatResponse>("/api/assistant/chat", body, { signal });
}

export function getConversation(id: string, signal?: AbortSignal): Promise<Conversation> {
  return api.get<Conversation>(`/api/assistant/conversations/${encodeURIComponent(id)}`, {
    signal,
  });
}

/**
 * Taslağı kullanıcı onaylar (model bunu yapamaz: guardrail). Dönen
 * rezervasyon PendingPayment durumundadır; ardından normal ödeme akışı gelir.
 */
export function confirmDraft(draftId: string): Promise<Reservation> {
  return api.post<Reservation>(`/api/assistant/drafts/${encodeURIComponent(draftId)}/confirm`);
}

export function askKnowledge(
  body: { question: string; company?: string },
  signal?: AbortSignal,
): Promise<KnowledgeAnswer> {
  return api.post<KnowledgeAnswer>("/api/knowledge/ask", body, { signal });
}
