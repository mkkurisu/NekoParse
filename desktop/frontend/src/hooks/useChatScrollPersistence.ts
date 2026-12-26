import { useCallback, useEffect, useMemo, useRef } from "react";
import { desktopClient } from "../api/desktopClient";
import type { ChatScrollState, MessageRecord } from "../types/models";

export interface LiveScrollSnapshot {
  chatId: string;
  el: HTMLElement | null;
  hasMoreAfter: boolean;
  messages: MessageRecord[];
}

export function captureViewportState(
  chatId: string,
  el: HTMLElement,
  hasMoreAfter: boolean,
  messages: MessageRecord[]
): ChatScrollState | null {
  if (!chatId) {
    return null;
  }
  const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
  if (!hasMoreAfter && distFromBottom <= 32) {
    const lastSeq = messages[messages.length - 1]?.seq_id ?? 0;
    return {
      chat_id: chatId,
      anchor_message_id: lastSeq,
      pixel_offset: 0,
      at_bottom: true,
      updated_at: Date.now(),
    };
  }
  const containerRect = el.getBoundingClientRect();
  const rows = el.querySelectorAll<HTMLElement>("[data-message-id]");
  for (const row of rows) {
    const rect = row.getBoundingClientRect();
    if (rect.bottom > containerRect.top) {
      const id = Number(row.dataset.messageId);
      if (Number.isFinite(id) && id > 0) {
        const rawOffset = Math.round((rect.top - containerRect.top) * 100) / 100;
        return {
          chat_id: chatId,
          anchor_message_id: id,
          pixel_offset: Number.isFinite(rawOffset) ? rawOffset : 0,
          at_bottom: false,
          updated_at: Date.now(),
        };
      }
    }
  }
  return null;
}

function sendSave(state: ChatScrollState): void {
  const safeOffset = Number.isFinite(state.pixel_offset) ? state.pixel_offset : 0;
  const safeAnchor = state.anchor_message_id >= 0 ? state.anchor_message_id : 0;
  void desktopClient
    .saveChatScrollState(state.chat_id, safeAnchor, safeOffset, state.at_bottom)
    .catch(() => {});
}

export function useChatScrollPersistence() {
  const cacheRef = useRef<Map<string, ChatScrollState>>(new Map());
  const renderedChatIdRef = useRef<string | null>(null);
  const isRestoringRef = useRef(true);
  const debounceTimerRef = useRef<number | null>(null);
  const pendingWriteRef = useRef<ChatScrollState | null>(null);
  const liveCaptureRef = useRef<(() => LiveScrollSnapshot | null) | null>(null);

  const clearTimer = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  }, []);

  const flushPending = useCallback(() => {
    clearTimer();
    const pending = pendingWriteRef.current;
    pendingWriteRef.current = null;
    if (pending) {
      sendSave(pending);
    }
  }, [clearTimer]);

  const getScrollState = useCallback(async (chatId: string): Promise<ChatScrollState | null> => {
    if (!chatId) {
      return null;
    }
    const cached = cacheRef.current.get(chatId);
    if (cached) {
      return cached;
    }
    try {
      const stored = await desktopClient.getChatScrollState(chatId);
      if (stored && !cacheRef.current.has(chatId)) {
        cacheRef.current.set(chatId, stored);
      }
      return cacheRef.current.get(chatId) ?? stored;
    } catch {
      return null;
    }
  }, []);

  const saveImmediate = useCallback(
    (state: ChatScrollState) => {
      if (!state.chat_id) {
        return;
      }
      const next: ChatScrollState = {
        ...state,
        pixel_offset: Number.isFinite(state.pixel_offset) ? state.pixel_offset : 0,
        updated_at: state.updated_at > 0 ? state.updated_at : Date.now(),
      };
      cacheRef.current.set(next.chat_id, next);
      if (pendingWriteRef.current?.chat_id === next.chat_id) {
        clearTimer();
        pendingWriteRef.current = null;
      } else {
        clearTimer();
        const prevPending = pendingWriteRef.current;
        pendingWriteRef.current = null;
        if (prevPending) {
          sendSave(prevPending);
        }
      }
      sendSave(next);
    },
    [clearTimer]
  );

  const scheduleSave = useCallback(
    (state: ChatScrollState) => {
      if (!state.chat_id) {
        return;
      }
      if (renderedChatIdRef.current !== state.chat_id || isRestoringRef.current) {
        return;
      }
      const next: ChatScrollState = {
        ...state,
        pixel_offset: Number.isFinite(state.pixel_offset) ? state.pixel_offset : 0,
        updated_at: state.updated_at > 0 ? state.updated_at : Date.now(),
      };
      cacheRef.current.set(next.chat_id, next);
      pendingWriteRef.current = next;
      clearTimer();
      debounceTimerRef.current = window.setTimeout(() => {
        debounceTimerRef.current = null;
        const p = pendingWriteRef.current;
        pendingWriteRef.current = null;
        if (p) {
          sendSave(p);
        }
      }, 450);
    },
    [clearTimer]
  );

  const captureAndFlushCurrent = useCallback(() => {
    const snap = liveCaptureRef.current?.();
    if (
      snap &&
      snap.chatId &&
      snap.el &&
      renderedChatIdRef.current === snap.chatId &&
      !isRestoringRef.current
    ) {
      const captured = captureViewportState(snap.chatId, snap.el, snap.hasMoreAfter, snap.messages);
      if (captured) {
        saveImmediate(captured);
        return;
      }
    }
    flushPending();
  }, [flushPending, saveImmediate]);

  const lockForSwitch = useCallback(() => {
    isRestoringRef.current = true;
    renderedChatIdRef.current = null;
  }, []);

  const markRestored = useCallback((chatId: string) => {
    renderedChatIdRef.current = chatId;
    isRestoringRef.current = false;
  }, []);

  const registerLiveCapture = useCallback((fn: (() => LiveScrollSnapshot | null) | null) => {
    liveCaptureRef.current = fn;
  }, []);

  const clearChat = useCallback(
    (chatId: string) => {
      cacheRef.current.delete(chatId);
      if (pendingWriteRef.current?.chat_id === chatId) {
        clearTimer();
        pendingWriteRef.current = null;
      }
    },
    [clearTimer]
  );

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        captureAndFlushCurrent();
      }
    };
    window.addEventListener("pagehide", captureAndFlushCurrent);
    window.addEventListener("beforeunload", captureAndFlushCurrent);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", captureAndFlushCurrent);
      window.removeEventListener("beforeunload", captureAndFlushCurrent);
      document.removeEventListener("visibilitychange", onVisibility);
      captureAndFlushCurrent();
    };
  }, [captureAndFlushCurrent]);

  return useMemo(
    () => ({
      renderedChatIdRef,
      isRestoringRef,
      getScrollState,
      saveImmediate,
      scheduleSave,
      flushPending,
      captureAndFlushCurrent,
      lockForSwitch,
      markRestored,
      registerLiveCapture,
      clearChat,
    }),
    [
      getScrollState,
      saveImmediate,
      scheduleSave,
      flushPending,
      captureAndFlushCurrent,
      lockForSwitch,
      markRestored,
      registerLiveCapture,
      clearChat,
    ]
  );
}

export type ChatScrollPersistence = ReturnType<typeof useChatScrollPersistence>;
