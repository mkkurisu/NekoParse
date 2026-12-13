import { useEffect, useLayoutEffect, useRef } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import type { ScrollIntent } from "../hooks/useChatFeed";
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
  highlightedSeq: number | null;
  scrollIntent: ScrollIntent | null;
  lowEndMode: boolean;
  mediaOrigin: string;
  locale: Locale;
  t: Translations;
  onLoadOlder: (prevScrollHeight: number) => void;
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
  highlightedSeq,
  scrollIntent,
  lowEndMode,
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

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el || !scrollIntent) {
      return;
    }
    if (scrollIntent.kind === "top") {
      el.scrollTop = 0;
    } else if (scrollIntent.kind === "bottom") {
      el.scrollTop = el.scrollHeight;
    } else if (
      scrollIntent.kind === "preserve-prepend" &&
      typeof scrollIntent.prevScrollHeight === "number"
    ) {
      el.scrollTop += el.scrollHeight - scrollIntent.prevScrollHeight;
    } else if (scrollIntent.kind === "seq" && scrollIntent.seq !== undefined) {
      const target = el.querySelector<HTMLElement>(
        `[data-seq="${scrollIntent.seq}"]`
      );
      if (target) {
        target.scrollIntoView({
          block: "center",
          behavior: lowEndMode ? "auto" : "smooth",
        });
      }
    }
  }, [lowEndMode, scrollIntent]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || messages.length === 0) {
      return;
    }
    const handleScroll = () => {
      const now = Date.now();
      if (now - lastVisibleCheckRef.current < 220) {
        return;
      }
      lastVisibleCheckRef.current = now;
      const box = el.getBoundingClientRect();
      const rows = el.querySelectorAll<HTMLElement>("[data-seq]");
      let lastVisible: number | null = null;
      for (const row of rows) {
        const r = row.getBoundingClientRect();
        if (r.top <= box.bottom && r.bottom >= box.top) {
          const parsed = Number(row.dataset.seq);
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
  }, [messages.length, onVisibleSeq]);

  return (
    <div className="chat-feed-wrap">
      <div className="chat-feed-scroll" ref={scrollRef}>
        {hasMoreBefore && (
          <button
            type="button"
            className="btn feed-chunk-btn"
            disabled={loading}
            onClick={() => {
              const h = scrollRef.current?.scrollHeight ?? 0;
              onLoadOlder(h);
            }}
          >
            {loading ? t.loading : t.loadOlder}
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
            {loading ? t.loading : t.loadNewer}
          </button>
        )}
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
