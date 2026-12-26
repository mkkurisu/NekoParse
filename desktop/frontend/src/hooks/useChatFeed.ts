import { useCallback, useEffect, useRef, useState } from "react";
import { desktopClient } from "../api/desktopClient";
import type { ChatScrollState, DefaultOpenOrder, MessageRecord, PageMode, PageSizeOption } from "../types/models";
import { appendUniqueMessages, fetchPageResult, makeScrollState, resolveInitialChatLoad, type InitialLoadResult } from "./chatFeedLoader";

export interface ScrollMetrics { scrollHeight: number; scrollTop: number }
export type LoadingDirection = "older" | "newer" | "jump" | null;
export interface ScrollIntent {
  kind: "top" | "bottom" | "anchor" | "jump" | "preserve-prepend";
  seq?: number;
  pixelOffset?: number;
  prevScrollHeight?: number;
  prevScrollTop?: number;
  nonce: number;
}
interface UseChatFeedArgs {
  chatId: string | null;
  pageSize: PageSizeOption;
  defaultOpenOrder: DefaultOpenOrder;
  getScrollState: (chatId: string) => Promise<ChatScrollState | null>;
  saveImmediate: (state: ChatScrollState) => void;
  lockForSwitch: () => void;
}

export function useChatFeed({
  chatId,
  pageSize,
  defaultOpenOrder,
  getScrollState,
  saveImmediate,
  lockForSwitch,
}: UseChatFeedArgs) {
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [hasMoreBefore, setHasMoreBefore] = useState(false);
  const [hasMoreAfter, setHasMoreAfter] = useState(false);
  const [loadingDirection, setLoadingDirection] = useState<LoadingDirection>(null);
  const [highlightedSeq, setHighlightedSeq] = useState<number | null>(null);
  const [scrollIntent, setScrollIntent] = useState<ScrollIntent | null>(null);

  const reqGenRef = useRef(0);
  const nonceRef = useRef(0);
  const inFlightRef = useRef(false);
  const highlightTimerRef = useRef<number | null>(null);
  const pendingJumpRef = useRef<{ chatId: string; seq: number } | null>(null);
  const chatIdRef = useRef(chatId);
  const pageSizeRef = useRef(pageSize);
  const defaultOpenOrderRef = useRef(defaultOpenOrder);
  const messagesRef = useRef(messages);
  const hasMoreBeforeRef = useRef(hasMoreBefore);
  const hasMoreAfterRef = useRef(hasMoreAfter);

  chatIdRef.current = chatId;
  pageSizeRef.current = pageSize;
  defaultOpenOrderRef.current = defaultOpenOrder;
  messagesRef.current = messages;
  hasMoreBeforeRef.current = hasMoreBefore;
  hasMoreAfterRef.current = hasMoreAfter;

  const nextNonce = () => ++nonceRef.current;

  const triggerHighlight = useCallback((seq: number) => {
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    setHighlightedSeq(seq);
    highlightTimerRef.current = window.setTimeout(() => setHighlightedSeq(null), 2000);
  }, []);

  const applyPage = useCallback(
    (res: InitialLoadResult) => {
      setMessages(res.messages);
      setHasMoreBefore(res.hasMoreBefore);
      setHasMoreAfter(res.hasMoreAfter);
      setScrollIntent({ ...res.intent, nonce: nextNonce() });
      if (res.highlightSeq !== undefined) {
        triggerHighlight(res.highlightSeq);
      }
    },
    [triggerHighlight]
  );

  const replaceWithPage = useCallback(
    async (
      targetChatId: string,
      mode: PageMode,
      anchorSeq: number,
      intent: Omit<ScrollIntent, "nonce">,
      onLoaded?: (msgs: MessageRecord[]) => void
    ) => {
      const gen = ++reqGenRef.current;
      lockForSwitch();
      inFlightRef.current = true;
      setLoadingDirection("jump");
      try {
        const res = await fetchPageResult(targetChatId, mode, anchorSeq, pageSizeRef.current, intent, () => gen !== reqGenRef.current);
        if (!res) return false;
        applyPage(res);
        onLoaded?.(res.messages);
        return true;
      } finally {
        if (gen === reqGenRef.current) {
          inFlightRef.current = false;
          setLoadingDirection(null);
        }
      }
    },
    [applyPage, lockForSwitch]
  );

  useEffect(() => {
    const gen = ++reqGenRef.current;
    inFlightRef.current = false;
    lockForSwitch();
    setMessages([]);
    setHasMoreBefore(false);
    setHasMoreAfter(false);
    setHighlightedSeq(null);
    setScrollIntent(null);
    setLoadingDirection(null);
    if (!chatId) {
      return;
    }
    const jumpSeq = pendingJumpRef.current?.chatId === chatId ? pendingJumpRef.current.seq : null;
    if (jumpSeq !== null) {
      pendingJumpRef.current = null;
    }
    inFlightRef.current = true;
    setLoadingDirection("jump");
    void resolveInitialChatLoad({
      chatId, pageSize: pageSizeRef.current, defaultOpenOrder: defaultOpenOrderRef.current,
      jumpSeq, getScrollState, saveImmediate, isStale: () => gen !== reqGenRef.current,
    })
      .then((res) => res && gen === reqGenRef.current && applyPage(res))
      .finally(() => { if (gen === reqGenRef.current) { inFlightRef.current = false; setLoadingDirection(null); } });
  }, [applyPage, chatId, getScrollState, lockForSwitch, saveImmediate]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const loadEdge = useCallback(
    async (direction: "older" | "newer", getMetrics?: () => ScrollMetrics | null) => {
      const targetChatId = chatIdRef.current;
      const list = messagesRef.current;
      const anchor = direction === "older" ? list[0] : list[list.length - 1];
      const hasMore = direction === "older" ? hasMoreBeforeRef.current : hasMoreAfterRef.current;
      if (!targetChatId || !hasMore || inFlightRef.current || !anchor) {
        return;
      }
      const gen = reqGenRef.current;
      inFlightRef.current = true;
      setLoadingDirection(direction);
      try {
        const res = await desktopClient.getMessagesPage(targetChatId, {
          mode: direction === "older" ? "before" : "after", anchor_seq: anchor.seq_id, page_size: pageSizeRef.current,
        });
        if (gen !== reqGenRef.current) return;
        const metrics = getMetrics?.() ?? null;
        let addedCount = 0;
        setMessages((prev) => {
          const merged = appendUniqueMessages(prev, res.messages, direction === "older");
          addedCount = merged.added;
          return merged.next;
        });
        if (direction === "older") {
          setHasMoreBefore(res.messages.length > 0 && res.has_more_before);
          if (addedCount > 0) setScrollIntent({ kind: "preserve-prepend", prevScrollHeight: metrics?.scrollHeight ?? 0, prevScrollTop: metrics?.scrollTop ?? 0, nonce: nextNonce() });
        } else {
          setHasMoreAfter(res.messages.length > 0 && res.has_more_after);
        }
      } finally {
        if (gen === reqGenRef.current) {
          inFlightRef.current = false;
          setLoadingDirection(null);
        }
      }
    },
    []
  );

  const loadOlder = useCallback((m: () => ScrollMetrics | null) => loadEdge("older", m), [loadEdge]);
  const loadNewer = useCallback(() => loadEdge("newer"), [loadEdge]);

  const jumpToOldest = useCallback(() => {
    const id = chatIdRef.current;
    return id ? replaceWithPage(id, "oldest", 0, { kind: "top" }, (msgs) => saveImmediate(makeScrollState(id, msgs[0]?.seq_id ?? 0, 0, false))) : Promise.resolve(false);
  }, [replaceWithPage, saveImmediate]);

  const jumpToLatest = useCallback(() => {
    const id = chatIdRef.current;
    return id ? replaceWithPage(id, "latest", 0, { kind: "bottom" }, (msgs) => saveImmediate(makeScrollState(id, msgs[msgs.length - 1]?.seq_id ?? 0, 0, true))) : Promise.resolve(false);
  }, [replaceWithPage, saveImmediate]);

  const jumpToSeq = useCallback(
    async (seq: number, targetChatId?: string) => {
      const destId = targetChatId ?? chatIdRef.current;
      if (!destId) return;
      saveImmediate(makeScrollState(destId, seq, 0, false));
      if (destId !== chatIdRef.current) {
        pendingJumpRef.current = { chatId: destId, seq };
        return;
      }
      if (messagesRef.current.some((m) => m.seq_id === seq)) {
        setScrollIntent({ kind: "jump", seq, pixelOffset: 0, nonce: nextNonce() });
        triggerHighlight(seq);
        return;
      }
      if (await replaceWithPage(destId, "around", seq, { kind: "jump", seq, pixelOffset: 0 })) {
        triggerHighlight(seq);
      }
    },
    [replaceWithPage, saveImmediate, triggerHighlight]
  );

  const toggleStar = useCallback(async (messageId: number) => {
    const id = chatIdRef.current;
    if (!id) return;
    const starred = await desktopClient.toggleStar(id, messageId);
    setMessages((prev) => prev.map((m) => (m.id === messageId ? { ...m, is_starred: starred } : m)));
  }, []);

  return {
    messages, hasMoreBefore, hasMoreAfter, loading: loadingDirection !== null,
    loadingDirection, highlightedSeq, scrollIntent, loadOlder, loadNewer,
    jumpToOldest, jumpToLatest, jumpToSeq, toggleStar,
  };
}
