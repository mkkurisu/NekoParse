import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import type { MessageRecord } from "../types/models";
import type { ScrollIntent, ScrollMetrics } from "./useChatFeed";

interface UseFeedScrollPinArgs {
  chatId: string;
  scrollRef: RefObject<HTMLDivElement | null>;
  columnRef: RefObject<HTMLDivElement | null>;
  messages: MessageRecord[];
  hasMoreBefore: boolean;
  hasMoreAfter: boolean;
  loading: boolean;
  scrollIntent: ScrollIntent | null;
  onLoadOlder: (getMetrics: () => ScrollMetrics | null) => void;
  onLoadNewer: () => void;
  onVisibleSeq: (chatId: string, seq: number) => void;
  onCommitLastRead: (chatId: string, seq: number) => void;
}

const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);

function centerSeqElement(el: HTMLElement, seq: number): boolean {
  const target = el.querySelector<HTMLElement>(`[data-seq-id="${seq}"]`);
  if (!target) {
    return false;
  }
  const box = el.getBoundingClientRect();
  const r = target.getBoundingClientRect();
  el.scrollTop += r.top + r.height / 2 - (box.top + box.height / 2);
  return true;
}

function findCenterSeq(el: HTMLElement): number | null {
  const box = el.getBoundingClientRect();
  const centerY = box.top + box.height / 2;
  const rows = el.querySelectorAll<HTMLElement>("[data-seq-id]");
  let bestSeq: number | null = null;
  let bestDist = Infinity;
  for (const row of rows) {
    const r = row.getBoundingClientRect();
    if (r.bottom < box.top || r.top > box.bottom) {
      continue;
    }
    const dist = Math.abs((r.top + r.bottom) / 2 - centerY);
    if (dist < bestDist) {
      const parsed = Number(row.dataset.seqId);
      if (!Number.isNaN(parsed)) {
        bestDist = dist;
        bestSeq = parsed;
      }
    }
  }
  return bestSeq;
}

export function useFeedScrollPin({
  chatId,
  scrollRef,
  columnRef,
  messages,
  hasMoreBefore,
  hasMoreAfter,
  loading,
  scrollIntent,
  onLoadOlder,
  onLoadNewer,
  onVisibleSeq,
  onCommitLastRead,
}: UseFeedScrollPinArgs) {
  const lastVisibleCheckRef = useRef(0);
  const programmaticScrollLockRef = useRef(0);
  const lastEdgeLoadAtRef = useRef(0);
  const lastScrollTopRef = useRef(0);
  const settledRef = useRef(false);
  const userInteractedRef = useRef(false);
  const pinCleanupRef = useRef<(() => void) | null>(null);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  const stopPinning = useCallback(() => {
    pinCleanupRef.current?.();
    pinCleanupRef.current = null;
  }, []);

  const getScrollMetrics = useCallback((): ScrollMetrics | null => {
    const el = scrollRef.current;
    if (!el) {
      return null;
    }
    return { scrollHeight: el.scrollHeight, scrollTop: el.scrollTop };
  }, [scrollRef]);

  useEffect(() => {
    stopPinning();
    settledRef.current = false;
    userInteractedRef.current = false;
    programmaticScrollLockRef.current = 0;
  }, [chatId, stopPinning]);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el || !scrollIntent) {
      return;
    }
    stopPinning();
    userInteractedRef.current = false;

    const applyPosition = () => {
      if (scrollIntent.kind === "top") {
        el.scrollTop = 0;
      } else if (scrollIntent.kind === "bottom") {
        el.scrollTop = el.scrollHeight;
      } else if (
        scrollIntent.kind === "preserve-prepend" &&
        typeof scrollIntent.prevScrollHeight === "number"
      ) {
        el.scrollTop =
          el.scrollHeight - scrollIntent.prevScrollHeight + (scrollIntent.prevScrollTop ?? 0);
      } else if (scrollIntent.kind === "seq" && scrollIntent.seq !== undefined) {
        centerSeqElement(el, scrollIntent.seq);
      }
      lastScrollTopRef.current = el.scrollTop;
    };

    applyPosition();
    settledRef.current = true;

    const needsPin = scrollIntent.kind === "seq" || scrollIntent.kind === "bottom";
    programmaticScrollLockRef.current = Date.now() + (needsPin ? 750 : 350);

    if (scrollIntent.commitLastRead && chatId) {
      const list = messagesRef.current;
      const targetSeq =
        scrollIntent.kind === "seq"
          ? scrollIntent.seq
          : scrollIntent.kind === "top"
            ? list[0]?.seq_id
            : list[list.length - 1]?.seq_id;
      if (targetSeq && targetSeq > 0) {
        onCommitLastRead(chatId, targetSeq);
      }
    }

    if (needsPin && columnRef.current && typeof ResizeObserver !== "undefined") {
      const col = columnRef.current;
      const ro = new ResizeObserver(() => {
        if (scrollIntent.kind === "bottom") {
          el.scrollTop = el.scrollHeight;
        } else if (scrollIntent.seq !== undefined) {
          centerSeqElement(el, scrollIntent.seq);
        }
        lastScrollTopRef.current = el.scrollTop;
      });
      ro.observe(col);
      const timer = window.setTimeout(() => stopPinning(), 700);
      pinCleanupRef.current = () => {
        ro.disconnect();
        window.clearTimeout(timer);
      };
    }

    return () => stopPinning();
  }, [chatId, columnRef, onCommitLastRead, scrollIntent, scrollRef, stopPinning]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || messages.length === 0) {
      return;
    }
    const markUserScroll = () => {
      stopPinning();
      programmaticScrollLockRef.current = 0;
      if (settledRef.current) {
        userInteractedRef.current = true;
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (SCROLL_KEYS.has(e.key)) {
        markUserScroll();
      }
    };
    const handleScroll = () => {
      const now = Date.now();
      const delta = el.scrollTop - lastScrollTopRef.current;
      lastScrollTopRef.current = el.scrollTop;

      if (now < programmaticScrollLockRef.current) {
        return;
      }
      if (!loading && now - lastEdgeLoadAtRef.current > 300) {
        const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
        if (hasMoreBefore && delta < 0 && el.scrollTop < 96) {
          lastEdgeLoadAtRef.current = now;
          onLoadOlder(getScrollMetrics);
          return;
        }
        if (hasMoreAfter && delta > 0 && distFromBottom < 96) {
          lastEdgeLoadAtRef.current = now;
          onLoadNewer();
          return;
        }
      }
      if (!settledRef.current || !userInteractedRef.current) {
        return;
      }
      if (now - lastVisibleCheckRef.current < 240) {
        return;
      }
      lastVisibleCheckRef.current = now;
      const centerSeq = findCenterSeq(el);
      if (centerSeq !== null) {
        onVisibleSeq(chatId, centerSeq);
      }
    };

    el.addEventListener("wheel", markUserScroll, { passive: true });
    el.addEventListener("touchstart", markUserScroll, { passive: true });
    el.addEventListener("pointerdown", markUserScroll, { passive: true });
    el.addEventListener("keydown", onKeyDown);
    el.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      for (const evt of ["wheel", "touchstart", "pointerdown"] as const) {
        el.removeEventListener(evt, markUserScroll);
      }
      el.removeEventListener("keydown", onKeyDown);
      el.removeEventListener("scroll", handleScroll);
    };
  }, [chatId, getScrollMetrics, hasMoreAfter, hasMoreBefore, loading, messages.length, onLoadNewer, onLoadOlder, onVisibleSeq, scrollRef, stopPinning]);

  return { getScrollMetrics };
}
