import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import type { ChatScrollState, MessageRecord } from "../types/models";
import type { ScrollIntent, ScrollMetrics } from "./useChatFeed";
import {
  captureViewportState,
  type LiveScrollSnapshot,
} from "./useChatScrollPersistence";

interface UseFeedScrollPinArgs {
  chatId: string;
  scrollRef: RefObject<HTMLDivElement | null>;
  columnRef: RefObject<HTMLDivElement | null>;
  messages: MessageRecord[];
  hasMoreBefore: boolean;
  hasMoreAfter: boolean;
  loading: boolean;
  scrollIntent: ScrollIntent | null;
  renderedChatIdRef: RefObject<string | null>;
  isRestoringRef: RefObject<boolean>;
  markRestored: (chatId: string) => void;
  scheduleSave: (state: ChatScrollState) => void;
  registerLiveCapture: (fn: (() => LiveScrollSnapshot | null) | null) => void;
  onLoadOlder: (getMetrics: () => ScrollMetrics | null) => void;
  onLoadNewer: () => void;
}

const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);

function alignMessageAnchor(el: HTMLElement, messageId: number, pixelOffset: number): boolean {
  const target = el.querySelector<HTMLElement>(`[data-message-id="${messageId}"]`);
  if (!target) {
    return false;
  }
  const box = el.getBoundingClientRect();
  const r = target.getBoundingClientRect();
  const safeOffset = Number.isFinite(pixelOffset) ? pixelOffset : 0;
  el.scrollTop += r.top - box.top - safeOffset;
  return true;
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
  renderedChatIdRef,
  isRestoringRef,
  markRestored,
  scheduleSave,
  registerLiveCapture,
  onLoadOlder,
  onLoadNewer,
}: UseFeedScrollPinArgs) {
  const lastCaptureAtRef = useRef(0);
  const programmaticScrollLockRef = useRef(0);
  const lastEdgeLoadAtRef = useRef(0);
  const lastScrollTopRef = useRef(0);
  const settledRef = useRef(false);
  const userInteractedRef = useRef(false);
  const pinCleanupRef = useRef<(() => void) | null>(null);
  const messagesRef = useRef(messages);
  const hasMoreAfterRef = useRef(hasMoreAfter);
  messagesRef.current = messages;
  hasMoreAfterRef.current = hasMoreAfter;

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
    registerLiveCapture(() => ({
      chatId,
      el: scrollRef.current,
      hasMoreAfter: hasMoreAfterRef.current,
      messages: messagesRef.current,
    }));
    return () => registerLiveCapture(null);
  }, [chatId, registerLiveCapture, scrollRef]);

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
      } else if (
        (scrollIntent.kind === "anchor" || scrollIntent.kind === "jump") &&
        scrollIntent.seq !== undefined
      ) {
        alignMessageAnchor(el, scrollIntent.seq, scrollIntent.pixelOffset ?? 0);
      }
      lastScrollTopRef.current = el.scrollTop;
    };

    applyPosition();
    settledRef.current = true;

    const needsPin =
      scrollIntent.kind === "anchor" ||
      scrollIntent.kind === "jump" ||
      scrollIntent.kind === "bottom";
    programmaticScrollLockRef.current = Date.now() + (needsPin ? 750 : 350);
    markRestored(chatId);

    if (needsPin && columnRef.current && typeof ResizeObserver !== "undefined") {
      const col = columnRef.current;
      const ro = new ResizeObserver(() => {
        if (scrollIntent.kind === "bottom") {
          el.scrollTop = el.scrollHeight;
        } else if (scrollIntent.seq !== undefined) {
          alignMessageAnchor(el, scrollIntent.seq, scrollIntent.pixelOffset ?? 0);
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
  }, [chatId, columnRef, markRestored, scrollIntent, scrollRef, stopPinning]);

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
      if (renderedChatIdRef.current !== chatId || isRestoringRef.current) {
        return;
      }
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
      if (now - lastCaptureAtRef.current < 150) {
        return;
      }
      lastCaptureAtRef.current = now;
      const state = captureViewportState(chatId, el, hasMoreAfterRef.current, messagesRef.current);
      if (state) {
        scheduleSave(state);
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
  }, [
    chatId,
    getScrollMetrics,
    hasMoreAfter,
    hasMoreBefore,
    isRestoringRef,
    loading,
    messages.length,
    onLoadNewer,
    onLoadOlder,
    renderedChatIdRef,
    scheduleSave,
    scrollRef,
    stopPinning,
  ]);

  return { getScrollMetrics };
}
