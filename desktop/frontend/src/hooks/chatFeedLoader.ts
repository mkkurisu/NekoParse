import { desktopClient } from "../api/desktopClient";
import type { ChatScrollState, DefaultOpenOrder, MessageRecord, PageMode, PageSizeOption } from "../types/models";
import type { ScrollIntent } from "./useChatFeed";

export function makeScrollState(
  chatId: string,
  anchorMessageId: number,
  pixelOffset: number,
  atBottom: boolean
): ChatScrollState {
  return {
    chat_id: chatId,
    anchor_message_id: anchorMessageId,
    pixel_offset: pixelOffset,
    at_bottom: atBottom,
    updated_at: Date.now(),
  };
}

export function appendUniqueMessages(prev: MessageRecord[], incoming: MessageRecord[], prepend: boolean) {
  const existing = new Set(prev.map((m) => m.seq_id));
  const fresh = incoming.filter((m) => !existing.has(m.seq_id));
  if (fresh.length === 0) {
    return { next: prev, added: 0 };
  }
  return { next: prepend ? [...fresh, ...prev] : [...prev, ...fresh], added: fresh.length };
}

export interface InitialLoadResult {
  messages: MessageRecord[];
  hasMoreBefore: boolean;
  hasMoreAfter: boolean;
  intent: Omit<ScrollIntent, "nonce">;
  highlightSeq?: number;
}

interface ResolveInitialLoadArgs {
  chatId: string;
  pageSize: PageSizeOption;
  defaultOpenOrder: DefaultOpenOrder;
  jumpSeq: number | null;
  getScrollState: (chatId: string) => Promise<ChatScrollState | null>;
  saveImmediate: (state: ChatScrollState) => void;
  isStale: () => boolean;
}

export async function fetchPageResult(
  chatId: string,
  mode: PageMode,
  anchorSeq: number,
  pageSize: PageSizeOption,
  intent: Omit<ScrollIntent, "nonce">,
  isStale: () => boolean
): Promise<InitialLoadResult | null> {
  const res = await desktopClient.getMessagesPage(chatId, {
    mode,
    anchor_seq: anchorSeq,
    page_size: pageSize,
  });
  if (isStale()) {
    return null;
  }
  return {
    messages: res.messages,
    hasMoreBefore: res.has_more_before,
    hasMoreAfter: res.has_more_after,
    intent,
  };
}

export async function resolveInitialChatLoad({
  chatId,
  pageSize,
  defaultOpenOrder,
  jumpSeq,
  getScrollState,
  saveImmediate,
  isStale,
}: ResolveInitialLoadArgs): Promise<InitialLoadResult | null> {
  // Priority 1: Explicit jump target (starred/search).
  if (jumpSeq !== null && jumpSeq > 0) {
    saveImmediate(makeScrollState(chatId, jumpSeq, 0, false));
    const page = await fetchPageResult(
      chatId,
      "around",
      jumpSeq,
      pageSize,
      { kind: "jump", seq: jumpSeq, pixelOffset: 0 },
      isStale
    );
    return page ? { ...page, highlightSeq: jumpSeq } : null;
  }

  // Priority 2: Saved per-chat scroll state.
  const saved = await getScrollState(chatId);
  if (isStale()) {
    return null;
  }
  if (saved) {
    if (saved.at_bottom) {
      return fetchPageResult(chatId, "latest", 0, pageSize, { kind: "bottom" }, isStale);
    }
    if (saved.anchor_message_id > 0) {
      const res = await desktopClient
        .getMessagesPage(chatId, {
          mode: "around",
          anchor_seq: saved.anchor_message_id,
          page_size: pageSize,
        })
        .catch(() => null);
      if (isStale()) {
        return null;
      }
      if (res?.messages.some((m) => m.seq_id === saved.anchor_message_id)) {
        return {
          messages: res.messages,
          hasMoreBefore: res.has_more_before,
          hasMoreAfter: res.has_more_after,
          intent: {
            kind: "anchor",
            seq: saved.anchor_message_id,
            pixelOffset: saved.pixel_offset,
          },
        };
      }
      // Stale or missing anchor: fall back to latest and overwrite record.
      const latest = await fetchPageResult(chatId, "latest", 0, pageSize, { kind: "bottom" }, isStale);
      if (latest) {
        saveImmediate(makeScrollState(chatId, latest.messages[latest.messages.length - 1]?.seq_id ?? 0, 0, true));
      }
      return latest;
    }
  }

  // Priority 3: First open (no saved state).
  const mode: PageMode = defaultOpenOrder === "oldest" ? "oldest" : "latest";
  return fetchPageResult(chatId, mode, 0, pageSize, { kind: mode === "oldest" ? "top" : "bottom" }, isStale);
}
