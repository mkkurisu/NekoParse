import { useCallback, useEffect, useRef, useState } from "react";
import { desktopClient } from "../api/desktopClient";
import type { DefaultOpenOrder, MessageRecord, PageMode, PageSizeOption } from "../types/models";

export interface ScrollMetrics {
  scrollHeight: number;
  scrollTop: number;
}

export type LoadingDirection = "older" | "newer" | "jump" | null;

export interface ScrollIntent {
  kind: "top" | "bottom" | "seq" | "preserve-prepend";
  seq?: number;
  prevScrollHeight?: number;
  prevScrollTop?: number;
  commitLastRead?: boolean;
  nonce: number;
}

interface UseChatFeedArgs {
  chatId: string | null;
  getInitialLastReadSeq: (chatId: string) => number | null;
  pageSize: PageSizeOption;
  defaultOpenOrder: DefaultOpenOrder;
}

function appendUnique(prev: MessageRecord[], incoming: MessageRecord[], prepend: boolean) {
  const existing = new Set(prev.map((m) => m.seq_id));
  const fresh = incoming.filter((m) => !existing.has(m.seq_id));
  if (fresh.length === 0) {
    return { next: prev, added: 0 };
  }
  return { next: prepend ? [...fresh, ...prev] : [...prev, ...fresh], added: fresh.length };
}

export function useChatFeed({
  chatId,
  getInitialLastReadSeq,
  pageSize,
  defaultOpenOrder,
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

  const chatIdRef = useRef(chatId);
  const pageSizeRef = useRef(pageSize);
  const defaultOpenOrderRef = useRef(defaultOpenOrder);
  const getInitialLastReadSeqRef = useRef(getInitialLastReadSeq);
  const messagesRef = useRef(messages);
  const hasMoreBeforeRef = useRef(hasMoreBefore);
  const hasMoreAfterRef = useRef(hasMoreAfter);

  chatIdRef.current = chatId;
  pageSizeRef.current = pageSize;
  defaultOpenOrderRef.current = defaultOpenOrder;
  getInitialLastReadSeqRef.current = getInitialLastReadSeq;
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

  const replaceWithPage = useCallback(
    async (mode: PageMode, anchorSeq: number, intent: Omit<ScrollIntent, "nonce">) => {
      const targetChatId = chatIdRef.current;
      if (!targetChatId) {
        return false;
      }
      const gen = ++reqGenRef.current;
      inFlightRef.current = true;
      setLoadingDirection("jump");
      try {
        const res = await desktopClient.getMessagesPage(targetChatId, {
          mode,
          anchor_seq: anchorSeq,
          page_size: pageSizeRef.current,
        });
        if (gen !== reqGenRef.current) {
          return false;
        }
        setMessages(res.messages);
        setHasMoreBefore(res.has_more_before);
        setHasMoreAfter(res.has_more_after);
        setScrollIntent({ ...intent, nonce: nextNonce() });
        return true;
      } finally {
        if (gen === reqGenRef.current) {
          inFlightRef.current = false;
          setLoadingDirection(null);
        }
      }
    },
    []
  );

  useEffect(() => {
    reqGenRef.current += 1;
    inFlightRef.current = false;
    setMessages([]);
    setHasMoreBefore(false);
    setHasMoreAfter(false);
    setHighlightedSeq(null);
    setScrollIntent(null);
    setLoadingDirection(null);
    if (!chatId) {
      return;
    }
    const resumeSeq = getInitialLastReadSeqRef.current(chatId);
    const hasResume = resumeSeq !== null && resumeSeq > 0;
    const mode: PageMode = hasResume ? "around" : defaultOpenOrderRef.current;
    void replaceWithPage(mode, hasResume ? resumeSeq : 0, {
      kind: hasResume ? "seq" : mode === "latest" ? "bottom" : "top",
      seq: hasResume ? resumeSeq : undefined,
      commitLastRead: false,
    });
  }, [chatId, replaceWithPage]);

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
          mode: direction === "older" ? "before" : "after",
          anchor_seq: anchor.seq_id,
          page_size: pageSizeRef.current,
        });
        if (gen !== reqGenRef.current) {
          return;
        }
        const metrics = getMetrics?.() ?? null;
        let addedCount = 0;
        setMessages((prev) => {
          const merged = appendUnique(prev, res.messages, direction === "older");
          addedCount = merged.added;
          return merged.next;
        });
        if (direction === "older") {
          setHasMoreBefore(res.messages.length > 0 && res.has_more_before);
          if (addedCount > 0) {
            setScrollIntent({
              kind: "preserve-prepend",
              prevScrollHeight: metrics?.scrollHeight ?? 0,
              prevScrollTop: metrics?.scrollTop ?? 0,
              nonce: nextNonce(),
            });
          }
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
  const jumpToOldest = useCallback(() => replaceWithPage("oldest", 0, { kind: "top", commitLastRead: true }), [replaceWithPage]);
  const jumpToLatest = useCallback(() => replaceWithPage("latest", 0, { kind: "bottom", commitLastRead: true }), [replaceWithPage]);

  const jumpToSeq = useCallback(
    async (seq: number) => {
      if (!chatIdRef.current) {
        return;
      }
      if (messagesRef.current.some((m) => m.seq_id === seq)) {
        setScrollIntent({ kind: "seq", seq, commitLastRead: true, nonce: nextNonce() });
        triggerHighlight(seq);
        return;
      }
      if (await replaceWithPage("around", seq, { kind: "seq", seq, commitLastRead: true })) {
        triggerHighlight(seq);
      }
    },
    [replaceWithPage, triggerHighlight]
  );

  const toggleStar = useCallback(async (messageId: number) => {
    const targetChatId = chatIdRef.current;
    if (!targetChatId) {
      return;
    }
    const starred = await desktopClient.toggleStar(targetChatId, messageId);
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, is_starred: starred } : m))
    );
  }, []);

  return {
    messages,
    hasMoreBefore,
    hasMoreAfter,
    loading: loadingDirection !== null,
    loadingDirection,
    highlightedSeq,
    scrollIntent,
    loadOlder,
    loadNewer,
    jumpToOldest,
    jumpToLatest,
    jumpToSeq,
    toggleStar,
  };
}
