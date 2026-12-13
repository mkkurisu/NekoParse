import { useCallback, useEffect, useRef, useState } from "react";
import { desktopClient } from "../api/desktopClient";
import type {
  DefaultOpenOrder,
  MessageRecord,
  PageMode,
  PageSizeOption,
} from "../types/models";

export interface ScrollIntent {
  kind: "top" | "bottom" | "seq" | "preserve-prepend";
  seq?: number;
  prevScrollHeight?: number;
  nonce: number;
}

interface UseChatFeedArgs {
  chatId: string | null;
  lastReadSeq: number | null;
  pageSize: PageSizeOption;
  defaultOpenOrder: DefaultOpenOrder;
}

export function useChatFeed({
  chatId,
  lastReadSeq,
  pageSize,
  defaultOpenOrder,
}: UseChatFeedArgs) {
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [hasMoreBefore, setHasMoreBefore] = useState(false);
  const [hasMoreAfter, setHasMoreAfter] = useState(false);
  const [loading, setLoading] = useState(false);
  const [highlightedSeq, setHighlightedSeq] = useState<number | null>(null);
  const [scrollIntent, setScrollIntent] = useState<ScrollIntent | null>(null);

  const reqGenRef = useRef(0);
  const nonceRef = useRef(0);
  const highlightTimerRef = useRef<number | null>(null);
  const nextNonce = () => ++nonceRef.current;

  const triggerHighlight = useCallback((seq: number) => {
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    setHighlightedSeq(seq);
    highlightTimerRef.current = window.setTimeout(() => setHighlightedSeq(null), 1800);
  }, []);

  const replaceWithPage = useCallback(
    async (mode: PageMode, anchorSeq: number, intent: Omit<ScrollIntent, "nonce">) => {
      if (!chatId) {
        return;
      }
      const gen = ++reqGenRef.current;
      setLoading(true);
      try {
        const res = await desktopClient.getMessagesPage(chatId, {
          mode,
          anchor_seq: anchorSeq,
          page_size: pageSize,
        });
        if (gen !== reqGenRef.current) {
          return;
        }
        setMessages(res.messages);
        setHasMoreBefore(res.has_more_before);
        setHasMoreAfter(res.has_more_after);
        setScrollIntent({ ...intent, nonce: nextNonce() });
      } finally {
        if (gen === reqGenRef.current) {
          setLoading(false);
        }
      }
    },
    [chatId, pageSize]
  );

  useEffect(() => {
    reqGenRef.current += 1;
    setMessages([]);
    setHasMoreBefore(false);
    setHasMoreAfter(false);
    setHighlightedSeq(null);
    setScrollIntent(null);
    if (!chatId) {
      setLoading(false);
      return;
    }
    const hasResume = lastReadSeq !== null && lastReadSeq > 0;
    const mode: PageMode = hasResume ? "around" : defaultOpenOrder;
    void replaceWithPage(mode, hasResume ? lastReadSeq : 0, {
      kind: hasResume ? "seq" : mode === "latest" ? "bottom" : "top",
      seq: hasResume ? lastReadSeq : undefined,
    });
  }, [chatId, defaultOpenOrder, lastReadSeq, replaceWithPage]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const loadOlder = useCallback(
    async (prevScrollHeight: number) => {
      const first = messages[0];
      if (!chatId || !hasMoreBefore || loading || !first) {
        return;
      }
      const gen = reqGenRef.current;
      setLoading(true);
      try {
        const res = await desktopClient.getMessagesPage(chatId, {
          mode: "before",
          anchor_seq: first.seq_id,
          page_size: pageSize,
        });
        if (gen !== reqGenRef.current) {
          return;
        }
        setMessages((prev) => [...res.messages, ...prev]);
        setHasMoreBefore(res.has_more_before);
        setScrollIntent({ kind: "preserve-prepend", prevScrollHeight, nonce: nextNonce() });
      } finally {
        if (gen === reqGenRef.current) {
          setLoading(false);
        }
      }
    },
    [chatId, hasMoreBefore, loading, messages, pageSize]
  );

  const loadNewer = useCallback(async () => {
    const last = messages[messages.length - 1];
    if (!chatId || !hasMoreAfter || loading || !last) {
      return;
    }
    const gen = reqGenRef.current;
    setLoading(true);
    try {
      const res = await desktopClient.getMessagesPage(chatId, {
        mode: "after",
        anchor_seq: last.seq_id,
        page_size: pageSize,
      });
      if (gen !== reqGenRef.current) {
        return;
      }
      setMessages((prev) => [...prev, ...res.messages]);
      setHasMoreAfter(res.has_more_after);
    } finally {
      if (gen === reqGenRef.current) {
        setLoading(false);
      }
    }
  }, [chatId, hasMoreAfter, loading, messages, pageSize]);

  const jumpToOldest = useCallback(
    () => replaceWithPage("oldest", 0, { kind: "top" }),
    [replaceWithPage]
  );

  const jumpToLatest = useCallback(
    () => replaceWithPage("latest", 0, { kind: "bottom" }),
    [replaceWithPage]
  );

  const jumpToSeq = useCallback(
    async (seq: number) => {
      if (!chatId) {
        return;
      }
      if (messages.some((m) => m.seq_id === seq)) {
        setScrollIntent({ kind: "seq", seq, nonce: nextNonce() });
        triggerHighlight(seq);
        return;
      }
      await replaceWithPage("around", seq, { kind: "seq", seq });
      triggerHighlight(seq);
    },
    [chatId, messages, replaceWithPage, triggerHighlight]
  );

  const toggleStar = useCallback(
    async (messageId: number) => {
      if (!chatId) {
        return;
      }
      const starred = await desktopClient.toggleStar(chatId, messageId);
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, is_starred: starred } : m))
      );
    },
    [chatId]
  );

  return {
    messages,
    hasMoreBefore,
    hasMoreAfter,
    loading,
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
