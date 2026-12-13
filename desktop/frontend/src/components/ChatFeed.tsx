import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import type {
  LoadingDirection,
  ScrollIntent,
  ScrollMetrics,
} from "../hooks/useChatFeed";
import type { Translations } from "../i18n";
import type { Locale, MessageRecord } from "../types/models";
import { formatDateHeading } from "../utils/format";
import { MessageBubble } from "./MessageBubble";

interface ChatFeedProps {
  messages: MessageRecord[];
  selfParticipantId: number | null;
  hasMoreBefore: boolean;
  hasMoreAfter: boolean;
  loading: boolean;
  loadingDirection: LoadingDirection;
  highlightedSeq: number | null;
  scrollIntent: ScrollIntent | null;
  mediaOrigin: string;
  locale: Locale;
  t: Translations;
  onLoadOlder: (getMetrics: () => ScrollMetrics | null) => void;
  onLoadNewer: () => void;
  onJumpToOldest: () => void;
  onJumpToLatest: () => void;
  onToggleStar: (messageId: number) => void;
  onOpenLightbox: (message: MessageRecord) => void;
  onVisibleSeq: (seq: number) => void;
}

export function ChatFeed({
  messages,
  selfParticipantId,
  hasMoreBefore,
  hasMoreAfter,
  loading,
  loadingDirection,
  highlightedSeq,
  scrollIntent,
  mediaOrigin,
  locale,
  t,
  onLoadOlder,
  onLoadNewer,
  onJumpToOldest,
  onJumpToLatest,
  onToggleStar,
  onOpenLightbox,
  onVisibleSeq,
}: ChatFeedProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const lastVisibleCheckRef = useRef(0);
  const programmaticScrollLockRef = useRef(0);
  const lastEdgeLoadAtRef = useRef(0);
  const lastScrollTopRef = useRef(0);

  const getScrollMetrics = useCallback((): ScrollMetrics | null => {
    const el = scrollRef.current;
    if (!el) {
      return null;
    }
    return { scrollHeight: el.scrollHeight, scrollTop: el.scrollTop };
  }, []);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el || !scrollIntent) {
      return;
    }
    programmaticScrollLockRef.current = Date.now() + 450;
    if (scrollIntent.kind === "top") {
      el.scrollTop = 0;
    } else if (scrollIntent.kind === "bottom") {
      el.scrollTop = el.scrollHeight;
    } else if (
      scrollIntent.kind === "preserve-prepend" &&
      typeof scrollIntent.prevScrollHeight === "number"
    ) {
      const prevTop = scrollIntent.prevScrollTop ?? 0;
      el.scrollTop = el.scrollHeight - scrollIntent.prevScrollHeight + prevTop;
    } else if (scrollIntent.kind === "seq" && scrollIntent.seq !== undefined) {
      const target = el.querySelector<HTMLElement>(
        `[data-seq-id="${scrollIntent.seq}"]`
      );
      if (target) {
        target.scrollIntoView({
          block: "center",
          behavior: "auto",
        });
      }
    }
    lastScrollTopRef.current = el.scrollTop;
  }, [scrollIntent]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || messages.length === 0) {
      return;
    }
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

      if (now - lastVisibleCheckRef.current < 240) {
        return;
      }
      lastVisibleCheckRef.current = now;
      const box = el.getBoundingClientRect();
      const rows = el.querySelectorAll<HTMLElement>("[data-seq-id]");
      let lastVisible: number | null = null;
      for (const row of rows) {
        const r = row.getBoundingClientRect();
        if (r.top <= box.bottom && r.bottom >= box.top) {
          const parsed = Number(row.dataset.seqId);
          if (!Number.isNaN(parsed)) {
            lastVisible = parsed;
          }
        }
      }
      if (lastVisible !== null) {
        onVisibleSeq(lastVisible);
      }
    };
    el.addEventListener("scroll", handleScroll, { passive: true });
    return () => el.removeEventListener("scroll", handleScroll);
  }, [
    getScrollMetrics,
    hasMoreAfter,
    hasMoreBefore,
    loading,
    messages.length,
    onLoadNewer,
    onLoadOlder,
    onVisibleSeq,
  ]);

  return (
    <div className="chat-feed-wrap">
      <div className="chat-feed-scroll" ref={scrollRef}>
        <div className="chat-feed-column">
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
