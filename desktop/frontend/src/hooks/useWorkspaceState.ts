import { useCallback, useEffect, useRef, useState } from "react";
import { desktopClient, onImportProgress } from "../api/desktopClient";
import { formatMessage, type Translations } from "../i18n";
import type { ChatRecord, ImportProgress, Participant } from "../types/models";
import { isDefaultSelfParticipantName } from "../utils/messageFormat";

const NEUTRAL_CHATS_KEY = "nekoparse.neutralChats.v1";

function loadNeutralChats(): Set<string> {
  try {
    const raw = localStorage.getItem(NEUTRAL_CHATS_KEY);
    if (!raw) {
      return new Set();
    }
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? new Set(parsed.filter((x): x is string => typeof x === "string"))
      : new Set();
  } catch {
    return new Set();
  }
}

function saveNeutralChats(set: Set<string>): void {
  try {
    localStorage.setItem(NEUTRAL_CHATS_KEY, JSON.stringify([...set]));
  } catch {
    // Ignore storage quota errors cleanly.
  }
}

export function useWorkspaceState(
  initialChatId: string | null,
  t: Translations,
  onActiveChatPersisted: (id: string | null) => void
) {
  const [bootSplash, setBootSplash] = useState(true);
  const [platformOs, setPlatformOs] = useState("");
  const [windowTranslucent, setWindowTranslucent] = useState(false);
  const [mediaOrigin, setMediaOrigin] = useState("");
  const [chats, setChats] = useState<ChatRecord[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(initialChatId);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<ImportProgress | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const lastReadMapRef = useRef<Map<string, number>>(new Map());
  const neutralChatsRef = useRef<Set<string>>(loadNeutralChats());
  const chatsRef = useRef<ChatRecord[]>(chats);
  chatsRef.current = chats;

  const refreshChats = useCallback(async () => {
    const list = await desktopClient.listChats();
    for (const c of list) {
      if (
        c.last_read_seq_id !== null &&
        c.last_read_seq_id > 0 &&
        !lastReadMapRef.current.has(c.id)
      ) {
        lastReadMapRef.current.set(c.id, c.last_read_seq_id);
      }
    }
    setChats(list);
    setActiveChatId((prev) => {
      if (prev && list.some((c) => c.id === prev)) {
        return prev;
      }
      return list[0]?.id ?? null;
    });
  }, []);

  useEffect(() => {
    let active = true;
    const unsub = onImportProgress((p) => setImportProgress(p));
    void (async () => {
      try {
        const info = await desktopClient.getPlatformInfo();
        if (active) {
          setPlatformOs(info.os);
          setWindowTranslucent(Boolean(info.windowTranslucent));
          setMediaOrigin(info.mediaOrigin);
        }
        await refreshChats();
      } finally {
        if (active) {
          window.setTimeout(() => setBootSplash(false), 260);
        }
      }
    })();
    return () => {
      active = false;
      unsub();
    };
  }, [refreshChats]);

  useEffect(() => {
    onActiveChatPersisted(activeChatId);
    if (!activeChatId) {
      setParticipants([]);
      return;
    }
    let cancelled = false;
    void desktopClient.listParticipants(activeChatId).then((res) => {
      if (cancelled) {
        return;
      }
      setParticipants(res);
      const current = chatsRef.current.find((c) => c.id === activeChatId);
      if (
        current &&
        current.self_participant_id === null &&
        !neutralChatsRef.current.has(activeChatId)
      ) {
        const match = res.find((p) => isDefaultSelfParticipantName(p.name));
        if (match) {
          void desktopClient.setSelfParticipant(activeChatId, match.id).then(() => {
            if (!cancelled) {
              setChats((prev) =>
                prev.map((c) =>
                  c.id === activeChatId && c.self_participant_id === null
                    ? { ...c, self_participant_id: match.id }
                    : c
                )
              );
            }
          });
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeChatId, onActiveChatPersisted]);

  const runImport = useCallback(
    async (kind: "zip" | "folder") => {
      if (importing) {
        return;
      }
      setImportError(null);
      const picked =
        kind === "zip"
          ? await desktopClient.pickZipFile()
          : await desktopClient.pickFolder();
      if (!picked) {
        return;
      }
      setImporting(true);
      setImportProgress({ stage: "preparing", current: 0, total: 0, message: "" });
      try {
        const summary =
          kind === "zip"
            ? await desktopClient.importZip(picked)
            : await desktopClient.importFolder(picked, false);
        await refreshChats();
        setActiveChatId(summary.chat.id);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setImportError(formatMessage(t.importError, { error: msg }));
      } finally {
        setImporting(false);
        setImportProgress(null);
      }
    },
    [importing, refreshChats, t.importError]
  );

  const deleteChat = useCallback(
    async (chatId: string) => {
      await desktopClient.deleteChat(chatId);
      lastReadMapRef.current.delete(chatId);
      await refreshChats();
    },
    [refreshChats]
  );

  const changeSelfParticipant = useCallback(
    async (participantId: number | null) => {
      if (!activeChatId) {
        return;
      }
      await desktopClient.setSelfParticipant(activeChatId, participantId);
      if (participantId === null) {
        neutralChatsRef.current.add(activeChatId);
      } else {
        neutralChatsRef.current.delete(activeChatId);
      }
      saveNeutralChats(neutralChatsRef.current);
      setChats((prev) =>
        prev.map((c) =>
          c.id === activeChatId ? { ...c, self_participant_id: participantId } : c
        )
      );
    },
    [activeChatId]
  );

  const markLastReadSynced = useCallback((chatId: string, seq: number) => {
    lastReadMapRef.current.set(chatId, seq);
  }, []);

  const getLastReadSeq = useCallback(
    (chatId: string): number | null => lastReadMapRef.current.get(chatId) ?? null,
    []
  );

  return {
    bootSplash,
    platformOs,
    windowTranslucent,
    mediaOrigin,
    chats,
    activeChatId,
    setActiveChatId,
    participants,
    importing,
    importProgress,
    importError,
    setImportError,
    runImport,
    deleteChat,
    changeSelfParticipant,
    markLastReadSynced,
    getLastReadSeq,
  };
}
