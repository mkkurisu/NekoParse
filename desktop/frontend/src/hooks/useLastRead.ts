import { useCallback, useEffect, useRef } from "react";
import { desktopClient } from "../api/desktopClient";

export function useLastRead(
  chatId: string | null,
  onSynced?: (chatId: string, seq: number) => void
) {
  const timerRef = useRef<number | null>(null);
  const pendingRef = useRef<{ chatId: string; seq: number } | null>(null);

  const flush = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const pending = pendingRef.current;
    if (!pending) {
      return;
    }
    pendingRef.current = null;
    void desktopClient
      .setLastReadSeq(pending.chatId, pending.seq)
      .then(() => onSynced?.(pending.chatId, pending.seq))
      .catch(() => {});
  }, [onSynced]);

  const scheduleLastRead = useCallback(
    (seq: number) => {
      if (!chatId || seq <= 0) {
        return;
      }
      pendingRef.current = { chatId, seq };
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(flush, 450);
    },
    [chatId, flush]
  );

  const cancelLastRead = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    pendingRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      flush();
    };
  }, [chatId, flush]);

  return { scheduleLastRead, flushLastRead: flush, cancelLastRead };
}
