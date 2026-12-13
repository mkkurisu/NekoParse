import { useCallback, useEffect, useState } from "react";
import brandImg from "./assets/nekoparse-brand.png";
import { ChatFeed } from "./components/ChatFeed";
import { ChatHeader } from "./components/ChatHeader";
import { DateJumpPanel } from "./components/DateJumpPanel";
import { EmptyState } from "./components/EmptyState";
import { ImportProgressBanner } from "./components/ImportProgressBanner";
import { Lightbox } from "./components/Lightbox";
import { MediaGalleryPanel } from "./components/MediaGalleryPanel";
import { RightDrawer } from "./components/RightDrawer";
import { SearchPanel } from "./components/SearchPanel";
import { SettingsModal } from "./components/SettingsModal";
import { Sidebar } from "./components/Sidebar";
import { StarredPanel } from "./components/StarredPanel";
import { useChatFeed } from "./hooks/useChatFeed";
import { useLastRead } from "./hooks/useLastRead";
import { useWorkspaceState } from "./hooks/useWorkspaceState";
import { getTranslations } from "./i18n";
import type { AppSettings, DrawerTab, MessageRecord } from "./types/models";
import { installContextMenuGuard } from "./utils/contextMenu";
import { applyThemeToDOM, loadSettings, saveSettings } from "./utils/settings";

export function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeDrawer, setActiveDrawer] = useState<DrawerTab>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [lightboxState, setLightboxState] = useState<{
    items: MessageRecord[];
    index: number;
  } | null>(null);

  const t = getTranslations(settings.locale);

  useEffect(() => installContextMenuGuard(), []);

  useEffect(() => {
    applyThemeToDOM(settings);
    saveSettings(settings);
  }, [settings]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const persistActiveChat = useCallback(
    (id: string | null) => updateSettings({ lastActiveChatId: id }),
    [updateSettings]
  );

  const ws = useWorkspaceState(settings.lastActiveChatId, t, persistActiveChat);
  const activeChat = ws.chats.find((c) => c.id === ws.activeChatId) ?? null;
  const activeChatId = activeChat?.id ?? null;

  useEffect(() => {
    setActiveDrawer(null);
    setLightboxState(null);
  }, [ws.activeChatId]);

  const feed = useChatFeed({
    chatId: activeChatId,
    getInitialLastReadSeq: ws.getLastReadSeq,
    pageSize: settings.pageSize,
    defaultOpenOrder: settings.defaultOpenOrder,
  });

  const { scheduleLastRead, flushLastRead, cancelLastRead } = useLastRead(
    activeChatId,
    ws.markLastReadSynced
  );

  const handleSelectChat = (chatId: string) => {
    if (chatId === ws.activeChatId) {
      return;
    }
    flushLastRead();
    ws.setActiveChatId(chatId);
  };

  const handleJumpToSeq = useCallback(
    (seq: number) => {
      cancelLastRead();
      void feed.jumpToSeq(seq);
    },
    [cancelLastRead, feed]
  );

  const handleJumpToOldest = useCallback(() => {
    cancelLastRead();
    void feed.jumpToOldest();
  }, [cancelLastRead, feed]);

  const handleJumpToLatest = useCallback(() => {
    cancelLastRead();
    void feed.jumpToLatest();
  }, [cancelLastRead, feed]);

  const openLightbox = (target: MessageRecord, pool?: MessageRecord[]) => {
    const rawPool =
      pool ??
      feed.messages.filter(
        (m) =>
          m.media_filename &&
          (m.media_type === "image" ||
            m.media_type === "gif" ||
            m.media_type === "sticker" ||
            m.media_type === "video")
      );
    const list = rawPool.filter((m) => Boolean(m.media_filename));
    const found = list.findIndex((m) => m.id === target.id);
    setLightboxState(found >= 0 ? { items: list, index: found } : { items: [target], index: 0 });
  };

  return (
    <div className="app-shell">
      <Sidebar
        open={sidebarOpen}
        chats={ws.chats}
        activeChatId={ws.activeChatId}
        importing={ws.importing}
        locale={settings.locale}
        t={t}
        onCollapse={() => setSidebarOpen(false)}
        onImportZip={() => void ws.runImport("zip")}
        onImportFolder={() => void ws.runImport("folder")}
        onSelectChat={handleSelectChat}
        onDeleteChat={(id) => void ws.deleteChat(id)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="main-workspace">
        <ChatHeader
          sidebarOpen={sidebarOpen}
          chat={activeChat}
          participants={ws.participants}
          activeDrawer={activeDrawer}
          t={t}
          onToggleSidebar={() => setSidebarOpen((v) => !v)}
          onChangeSelf={(pid) => void ws.changeSelfParticipant(pid)}
          onToggleDrawer={(tab) => setActiveDrawer((prev) => (prev === tab ? null : tab))}
        />

        <div className="workspace-body">
          {activeChat ? (
            <ChatFeed
              messages={feed.messages}
              selfParticipantId={activeChat.self_participant_id}
              hasMoreBefore={feed.hasMoreBefore}
              hasMoreAfter={feed.hasMoreAfter}
              loading={feed.loading}
              loadingDirection={feed.loadingDirection}
              highlightedSeq={feed.highlightedSeq}
              scrollIntent={feed.scrollIntent}
              mediaOrigin={ws.mediaOrigin}
              locale={settings.locale}
              t={t}
              onLoadOlder={(getMetrics) => void feed.loadOlder(getMetrics)}
              onLoadNewer={() => void feed.loadNewer()}
              onJumpToOldest={handleJumpToOldest}
              onJumpToLatest={handleJumpToLatest}
              onToggleStar={(id) => void feed.toggleStar(id)}
              onOpenLightbox={(m) => openLightbox(m)}
              onVisibleSeq={scheduleLastRead}
            />
          ) : (
            <EmptyState
              importing={ws.importing}
              t={t}
              onImportZip={() => void ws.runImport("zip")}
              onImportFolder={() => void ws.runImport("folder")}
            />
          )}

          <RightDrawer activeTab={activeDrawer} t={t} onClose={() => setActiveDrawer(null)}>
            {activeChat && activeDrawer === "search" && (
              <SearchPanel chatId={activeChat.id} locale={settings.locale} t={t} onJumpToSeq={handleJumpToSeq} />
            )}
            {activeChat && activeDrawer === "dates" && (
              <DateJumpPanel chatId={activeChat.id} locale={settings.locale} t={t} onJumpToSeq={handleJumpToSeq} />
            )}
            {activeChat && activeDrawer === "starred" && (
              <StarredPanel
                chatId={activeChat.id}
                locale={settings.locale}
                t={t}
                onJumpToSeq={handleJumpToSeq}
                onUnstar={(id) => void feed.toggleStar(id)}
              />
            )}
            {activeChat && activeDrawer === "gallery" && (
              <MediaGalleryPanel
                chatId={activeChat.id}
                mediaOrigin={ws.mediaOrigin}
                locale={settings.locale}
                t={t}
                onOpenLightbox={(m, list) => openLightbox(m, list)}
                onJumpToSeq={handleJumpToSeq}
              />
            )}
          </RightDrawer>
        </div>
      </main>

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        t={t}
        onUpdate={updateSettings}
        onClose={() => setSettingsOpen(false)}
      />

      {lightboxState && (
        <Lightbox
          items={lightboxState.items}
          index={lightboxState.index}
          mediaOrigin={ws.mediaOrigin}
          t={t}
          onIndexChange={(idx) =>
            setLightboxState((prev) => (prev ? { ...prev, index: idx } : null))
          }
          onJumpToSeq={handleJumpToSeq}
          onClose={() => setLightboxState(null)}
        />
      )}

      <ImportProgressBanner
        progress={ws.importProgress}
        error={ws.importError}
        t={t}
        onDismissError={() => ws.setImportError(null)}
      />

      {ws.bootSplash && (
        <div className="boot-splash">
          <img
            src={brandImg}
            alt={t.appName}
            style={{ width: 112, height: 112, objectFit: "contain" }}
          />
        </div>
      )}
    </div>
  );
}
