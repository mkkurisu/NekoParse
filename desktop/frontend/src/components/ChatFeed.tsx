import { useRef } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import type {
  LoadingDirection,
  ScrollIntent,
  ScrollMetrics,
} from "../hooks/useChatFeed";
import type { ChatScrollPersistence } from "../hooks/useChatScrollPersistence";
import { useFeedScrollPin } from "../hooks/useFeedScrollPin";
import type { Translations } from "../i18n";
import type { Locale, MessageRecord, WallpaperPattern } from "../types/models";
import { formatDateHeading } from "../utils/format";
import { ChatWallpaper } from "./ChatWallpaper";
import { MessageBubble } from "./MessageBubble";

interface ChatFeedProps {
  chatId: string;
  messages: MessageRecord[];
  selfParticipantId: number | null;
  hasMoreBefore: boolean;
  hasMoreAfter: boolean;
  loading: boolean;
  loadingDirection: LoadingDirection;
  highlightedSeq: number | null;
  scrollIntent: ScrollIntent | null;
  scrollPersistence: ChatScrollPersistence;
  wallpaperPattern: WallpaperPattern;
  wallpaperOpacity: number;
  mediaOrigin: string;
  locale: Locale;
  t: Translations;
  onLoadOlder: (getMetrics: () => ScrollMetrics | null) => void;
  onLoadNewer: () => void;
  onJumpToOldest: () => void;
  onJumpToLatest: () => void;
  onToggleStar: (messageId: number) => void;
  onOpenLightbox: (message: MessageRecord) => void;
}

export function ChatFeed({
  chatId,
  messages,
  selfParticipantId,
  hasMoreBefore,
  hasMoreAfter,
  loading,
  loadingDirection,
  highlightedSeq,
  scrollIntent,
  scrollPersistence,
  wallpaperPattern,
  wallpaperOpacity,
  mediaOrigin,
  locale,
  t,
  onLoadOlder,
  onLoadNewer,
  onJumpToOldest,
  onJumpToLatest,
  onToggleStar,
  onOpenLightbox,
}: ChatFeedProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const columnRef = useRef<HTMLDivElement | null>(null);

  const { getScrollMetrics } = useFeedScrollPin({
    chatId,
    scrollRef,
    columnRef,
    messages,
    hasMoreBefore,
    hasMoreAfter,
    loading,
    scrollIntent,
    renderedChatIdRef: scrollPersistence.renderedChatIdRef,
    isRestoringRef: scrollPersistence.isRestoringRef,
    markRestored: scrollPersistence.markRestored,
    scheduleSave: scrollPersistence.scheduleSave,
    registerLiveCapture: scrollPersistence.registerLiveCapture,
    onLoadOlder,
    onLoadNewer,
  });

  return (
    <div className="chat-feed-wrap">
      <ChatWallpaper
        idPrefix="canvas"
        pattern={wallpaperPattern}
        opacity={wallpaperOpacity}
        className="chat-wallpaper-layer"
      />
      <div className="chat-feed-scroll" ref={scrollRef} tabIndex={0}>
        <div className="chat-feed-column" ref={columnRef}>
          {hasMoreBefore && (
            <button
              type="button"
              className="btn feed-chunk-btn"
              disabled={loading}
              onClick={() => onLoadOlder(getScrollMetrics)}
            >
              {loadingDirection === "older" && <span className="feed-spinner" />}
              <span>{loadingDirection === "older" ? t.loading : t.loadOlder}</span>
            </button>
          )}

          {messages.map((msg, idx) => {
            const prev = idx > 0 ? messages[idx - 1] : null;
            const showDate = !prev || prev.date_key !== msg.date_key;
            const isSelf =
              selfParticipantId !== null && msg.sender_id === selfParticipantId;

            return (
              <div key={msg.id} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {showDate && (
                  <div className="date-divider">
                    {formatDateHeading(msg.date_key, locale)}
                  </div>
                )}
                <MessageBubble
                  message={msg}
                  isSelf={isSelf}
                  highlighted={highlightedSeq === msg.seq_id}
                  mediaOrigin={mediaOrigin}
                  locale={locale}
                  t={t}
                  onToggleStar={onToggleStar}
                  onOpenLightbox={onOpenLightbox}
                />
              </div>
            );
          })}

          {hasMoreAfter && (
            <button
              type="button"
              className="btn feed-chunk-btn"
              disabled={loading}
              onClick={onLoadNewer}
            >
              {loadingDirection === "newer" && <span className="feed-spinner" />}
              <span>{loadingDirection === "newer" ? t.loading : t.loadNewer}</span>
            </button>
          )}
        </div>
      </div>

      <div className="floating-jumps">
        <button
          type="button"
          className="jump-fab"
          title={t.jumpToTop}
          aria-label={t.jumpToTop}
          onClick={onJumpToOldest}
        >
          <ArrowUp size={16} />
        </button>
        <button
          type="button"
          className="jump-fab"
          title={t.jumpToBottom}
          aria-label={t.jumpToBottom}
          onClick={onJumpToLatest}
        >
          <ArrowDown size={16} />
        </button>
      </div>
    </div>
  );
}
