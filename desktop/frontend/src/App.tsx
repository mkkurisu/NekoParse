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
import { ToastBanner } from "./components/ToastBanner";
import { useChatFeed } from "./hooks/useChatFeed";
import { useChatScrollPersistence } from "./hooks/useChatScrollPersistence";
import { useLightboxState } from "./hooks/useLightboxState";
import { useWorkspaceState } from "./hooks/useWorkspaceState";
import { getTranslations } from "./i18n";
import type { AppSettings, DrawerTab } from "./types/models";
import { installContextMenuGuard } from "./utils/contextMenu";
import { applyThemeToDOM, loadSettings, saveSettings } from "./utils/settings";

export function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeDrawer, setActiveDrawer] = useState<DrawerTab>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [starVersion, setStarVersion] = useState(0);
  const lb = useLightboxState();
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
  useEffect(() => {
    document.documentElement.setAttribute(
      "data-window-translucent",
      ws.windowTranslucent ? "true" : "false"
    );
  }, [ws.windowTranslucent]);

  const activeChat = ws.chats.find((c) => c.id === ws.activeChatId) ?? null;
  const activeChatId = activeChat?.id ?? null;

  useEffect(() => {
    setActiveDrawer(null);
    lb.closeLightbox();
  }, [lb.closeLightbox, ws.activeChatId]);

  const scrollPersistence = useChatScrollPersistence();
  const feed = useChatFeed({
    chatId: activeChatId,
    pageSize: settings.pageSize,
    defaultOpenOrder: settings.defaultOpenOrder,
    getScrollState: scrollPersistence.getScrollState,
    saveImmediate: scrollPersistence.saveImmediate,
    lockForSwitch: scrollPersistence.lockForSwitch,
  });

  const handleSelectChat = (chatId: string) => {
    if (chatId === ws.activeChatId) {
      return;
    }
    scrollPersistence.captureAndFlushCurrent();
    scrollPersistence.lockForSwitch();
    ws.setActiveChatId(chatId);
  };

  const handleDeleteChat = (id: string) => {
    scrollPersistence.clearChat(id);
    void ws.deleteChat(id);
  };

  const handleJumpToSeq = useCallback(
    (seq: number) => void feed.jumpToSeq(seq),
    [feed]
  );
  const handleJumpToOldest = useCallback(() => void feed.jumpToOldest(), [feed]);
  const handleJumpToLatest = useCallback(() => void feed.jumpToLatest(), [feed]);
  const handleToggleStar = useCallback(
    async (messageId: number) => {
      await feed.toggleStar(messageId);
      setStarVersion((v) => v + 1);
    },
    [feed]
  );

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
        onDeleteChat={handleDeleteChat}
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
              chatId={activeChat.id}
              messages={feed.messages}
              selfParticipantId={activeChat.self_participant_id}
              hasMoreBefore={feed.hasMoreBefore}
              hasMoreAfter={feed.hasMoreAfter}
              loading={feed.loading}
              loadingDirection={feed.loadingDirection}
              highlightedSeq={feed.highlightedSeq}
              scrollIntent={feed.scrollIntent}
              scrollPersistence={scrollPersistence}
              wallpaperPattern={settings.wallpaperPattern}
              wallpaperOpacity={settings.wallpaperOpacity}
              mediaOrigin={ws.mediaOrigin}
              locale={settings.locale}
              t={t}
              onLoadOlder={(getMetrics) => void feed.loadOlder(getMetrics)}
              onLoadNewer={() => void feed.loadNewer()}
              onJumpToOldest={handleJumpToOldest}
              onJumpToLatest={handleJumpToLatest}
              onToggleStar={(id) => void handleToggleStar(id)}
              onOpenLightbox={(m) => lb.openLightbox(m, undefined, feed.messages)}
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
                starVersion={starVersion}
                locale={settings.locale}
                t={t}
                onJumpToSeq={handleJumpToSeq}
                onUnstar={(id) => void handleToggleStar(id)}
              />
            )}
            {activeChat && activeDrawer === "gallery" && (
              <MediaGalleryPanel
                chatId={activeChat.id}
                mediaOrigin={ws.mediaOrigin}
                locale={settings.locale}
                t={t}
                onOpenLightbox={(m, list, pg) => lb.openLightbox(m, list, undefined, pg)}
                onJumpToSeq={handleJumpToSeq}
              />
            )}
          </RightDrawer>
        </div>
      </main>

      <SettingsModal
        open={settingsOpen}
        platformOs={ws.platformOs}
        settings={settings}
        t={t}
        onUpdate={updateSettings}
        onClose={() => setSettingsOpen(false)}
      />

      {lb.lightboxState && (
        <Lightbox
          items={lb.lightboxState.items}
          index={lb.lightboxState.index}
          total={lb.lightboxState.total}
          hasMore={lb.lightboxState.hasMore}
          platformOs={ws.platformOs}
          mediaOrigin={ws.mediaOrigin}
          locale={settings.locale}
          t={t}
          onIndexChange={lb.setIndex}
          onLoadMore={lb.lightboxState.onLoadMore ? lb.handleLoadMore : undefined}
          onJumpToSeq={handleJumpToSeq}
          onClose={lb.closeLightbox}
        />
      )}

      <ImportProgressBanner
        progress={ws.importProgress}
        error={ws.importError}
        lowEndMode={settings.lowEndMode}
        t={t}
        onDismissError={() => ws.setImportError(null)}
      />

      <ToastBanner t={t} />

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
