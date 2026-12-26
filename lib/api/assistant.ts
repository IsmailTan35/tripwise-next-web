/**
 * Assistant endpoints: chat, conversation history and draft confirmation.
 *
 * GUARDRAIL: the model has no tool that takes a payment or finalizes a
 * reservation. At most the assistant creates a DRAFT; the draft comes back as a
 * structured confirmation card (`AssistantDraft`). The UI renders the card from
 * these fields and never triggers an action from the answer TEXT.
 */

import { api } from "./client";
import type { ConfirmReservationRequest, Reservation } from "./reservations";
import type { Dto } from "./types";

/** Tool names of the assistant API (a contract shared with the evaluation set). */
export type ToolName =
  | "search_trips"
  | "list_seats"
  | "create_reservation_draft"
  | "search_policies"
  | "get_my_reservations";

/**
 * Codes of the output check (guardrail): they arrive in `guardrails[]`. The list
 * matches the constants in the API; for an unknown code the UI shows a generic
 * warning.
 */
export const GUARDRAIL = {
  /** The model claimed a payment/confirmation that did not happen; the answer was replaced with safe text. */
  falseCompletionClaim: "false_completion_claim",
  /** The model tried to leak the system prompt; the answer was replaced. */
  promptLeak: "prompt_leak",
  /** The card number in the user's message was masked before being stored. */
  cardDataRedacted: "card_data_redacted",
} as const;

/** A tool call the assistant made while producing an answer. */
export type ToolCall = Omit<Dto<"AssistantToolCallDto">, "arguments"> & {
  /** The parameters the model sent, as is (`JsonElement` in the schema). */
  arguments: Record<string, unknown> | null;
};

/** The document section a policy answer is based on. */
export type Source = Dto<"KnowledgeSource">;

/** Which model tier (fast / strong) was chosen and why. */
export type AssistantRouting = Dto<"AssistantRoutingDto">;

export type AssistantUsage = Dto<"AssistantUsageDto">;

/* ------------------------------------------------------------------------------------------
 * CONFIRMATION CARD DATA SHAPE (single place)
 *
 * The structured form of the draft reservation the assistant creates; it comes
 * straight from the API schema (`AssistantDraftCardDto`). The card component
 * (`components/assistant/DraftReservationCard`) and the chat view use only this
 * type; if a field changes in the API, fix whatever the typecheck breaks
 * after `npm run gen:api`.
 *
 * It arrives as the `drafts` array in the chat response and in the assistant
 * messages of the conversation history. A draft is a `Reservation` record
 * (`source: "Assistant"`, `status: "Draft"`); `draftId` is the reservation id.
 * The card carries the state from when it was created (a card from history may
 * be stale); the current state is read with `getReservation(draftId)`.
 * `confirmPath` and `paymentPath` are the API's confirmation and payment
 * endpoints (`confirmAssistantDraft`, `payReservation` build the same paths from the id).
 * ---------------------------------------------------------------------------------------- */

export type AssistantDraftSeat = Dto<"AssistantDraftSeatDto">;

export type AssistantDraft = Dto<"AssistantDraftCardDto">;

/* ---------------------------------------------------------------------------------------- */

export type ChatResponse = Omit<Dto<"AssistantChatResponse">, "toolCalls"> & {
  toolCalls: ToolCall[];
};

/** A message in the conversation history. Tool calls and confirmation cards are part of the assistant message. */
export type AssistantMessage = Omit<Dto<"AssistantMessageDto">, "toolCalls" | "role"> & {
  /** The schema declares a plain `string`; the API only writes these two. */
  role: "user" | "assistant";
  toolCalls: ToolCall[];
};

export type Conversation = Omit<Dto<"AssistantConversationDto">, "messages"> & {
  messages: AssistantMessage[];
};

export type ChatRequest = {
  /** Empty on the first message; the server starts a new conversation. */
  conversationId?: string;
  message: string;
};

/**
 * Maximum number of seconds the browser waits for one chat answer. The local model
 * produces a tool-calling answer over several model turns; if the GPU is shared
 * with another job this can take 2-3 minutes (the API cuts a single model call
 * off at 120 seconds and returns 503). The default is 240 seconds;
 * change it with `NEXT_PUBLIC_ASSISTANT_TIMEOUT_SECONDS` (build time).
 */
export const ASSISTANT_TIMEOUT_SECONDS = (() => {
  const configured = Number(process.env.NEXT_PUBLIC_ASSISTANT_TIMEOUT_SECONDS);
  return Number.isFinite(configured) && configured >= 10 ? Math.round(configured) : 240;
})();

/** The longest message the API accepts (AssistantChatRequest validator). */
export const CHAT_MESSAGE_MAX = 2000;

export const ASSISTANT_ERROR = {
  /** 409: the previous message in this conversation is still being processed. */
  busy: "assistant.conversation_busy",
  conversationNotFound: "assistant.conversation_not_found",
  /** 503: the local model server (Ollama) was unreachable or the model call timed out on the server. */
  unavailable: "assistant.ai_unavailable",
  /** 404: the draft does not exist, belongs to someone else or did not come from the assistant. */
  draftNotFound: "assistant.draft_not_found",
} as const;

/**
 * Sends a message to the assistant. The local model answers in 5-80 seconds; the
 * request can be aborted with `signal` (aborting only ends the wait in the browser,
 * the server may still have produced the answer and written it to the conversation).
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
 * The USER confirms an assistant draft (the model cannot: it is not a tool but a
 * separate endpoint). The passenger details are saved and the reservation becomes
 * "awaiting payment"; payment goes through the normal `payReservation` flow.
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

/** A question straight to the policy documents (RAG), without the assistant. */
export function askKnowledge(
  body: { question: string; company?: string },
  signal?: AbortSignal,
): Promise<KnowledgeAnswer> {
  return api.post<KnowledgeAnswer>("/api/knowledge/ask", body, { signal });
}
