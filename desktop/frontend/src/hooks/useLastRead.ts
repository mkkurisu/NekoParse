import { useCallback, useEffect, useRef } from "react";
import { desktopClient } from "../api/desktopClient";

export function useLastRead(
  chatId: string | null,
  onSynced?: (chatId: string, seq: number) => void
) {
  const activeChatIdRef = useRef(chatId);
  activeChatIdRef.current = chatId;

  const timerRef = useRef<number | null>(null);
  const pendingRef = useRef<{ chatId: string; seq: number } | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const persistSeq = useCallback(
    (savingChatId: string, seq: number) => {
      if (!savingChatId || savingChatId !== activeChatIdRef.current || seq <= 0) {
        return;
      }
      void desktopClient
        .setLastReadSeq(savingChatId, seq)
        .then(() => onSynced?.(savingChatId, seq))
        .catch(() => {});
    },
    [onSynced]
  );

  const flush = useCallback(() => {
    clearTimer();
    const pending = pendingRef.current;
    pendingRef.current = null;
    if (!pending) {
      return;
    }
    persistSeq(pending.chatId, pending.seq);
  }, [clearTimer, persistSeq]);

  const scheduleLastRead = useCallback(
    (savingChatId: string, seq: number) => {
      if (!savingChatId || savingChatId !== activeChatIdRef.current || seq <= 0) {
        return;
      }
      pendingRef.current = { chatId: savingChatId, seq };
      clearTimer();
      timerRef.current = window.setTimeout(flush, 450);
    },
    [clearTimer, flush]
  );

  const commitLastRead = useCallback(
    (savingChatId: string, seq: number) => {
      clearTimer();
      pendingRef.current = null;
      persistSeq(savingChatId, seq);
    },
    [clearTimer, persistSeq]
  );

  const cancelLastRead = useCallback(() => {
    clearTimer();
    pendingRef.current = null;
  }, [clearTimer]);

  useEffect(() => {
    return () => {
      clearTimer();
      pendingRef.current = null;
    };
  }, [chatId, clearTimer]);

  return { scheduleLastRead, commitLastRead, flushLastRead: flush, cancelLastRead };
}
