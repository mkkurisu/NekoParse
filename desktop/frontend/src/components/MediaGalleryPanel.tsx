import { useEffect, useRef, useState } from "react";
import { FileText, Film, ImageOff, MessageSquare, Music } from "lucide-react";
import { buildMediaUrl, desktopClient } from "../api/desktopClient";
import { formatMessage, type Translations } from "../i18n";
import type { GalleryCategory, Locale, MessageRecord } from "../types/models";
import { formatDateHeading, formatNumber } from "../utils/format";

const CATEGORIES: readonly GalleryCategory[] = [
  "image",
  "gif",
  "video",
  "audio",
  "sticker",
  "document",
];

const GALLERY_PAGE_SIZE = 48;

interface MediaGalleryPanelProps {
  chatId: string;
  mediaOrigin: string;
  locale: Locale;
  t: Translations;
  onOpenLightbox: (item: MessageRecord, items: MessageRecord[]) => void;
  onJumpToSeq: (seq: number) => void;
}

export function MediaGalleryPanel({
  chatId,
  mediaOrigin,
  locale,
  t,
  onOpenLightbox,
  onJumpToSeq,
}: MediaGalleryPanelProps) {
  const [category, setCategory] = useState<GalleryCategory>("image");
  const [items, setItems] = useState<MessageRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failedIds, setFailedIds] = useState<Record<number, true>>({});
  const reqIdRef = useRef(0);

  const loadPage = async (cat: GalleryCategory, offset: number, append: boolean) => {
    const reqId = ++reqIdRef.current;
    setLoading(true);
    try {
      const page = await desktopClient.listMediaGallery(chatId, cat, GALLERY_PAGE_SIZE, offset);
      if (reqId !== reqIdRef.current) {
        return;
      }
      setItems((prev) => (append ? [...prev, ...page.items] : page.items));
      setTotal(page.total);
      setHasMore(page.has_more);
    } finally {
      if (reqId === reqIdRef.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    setItems([]);
    setFailedIds({});
    void loadPage(category, 0, false);
  }, [chatId, category]);

  const isVisualGrid = category === "image" || category === "gif" || category === "sticker";

  return (
    <>
      <div className="gallery-tabs">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            className={`gallery-tab ${category === cat ? "active" : ""}`}
            onClick={() => setCategory(cat)}
          >
            {t.galleryTabs[cat]}
          </button>
        ))}
      </div>

      <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
        {formatMessage(t.galleryTotal, { count: formatNumber(total, locale) })}
      </div>

      {!loading && items.length === 0 && (
        <div style={{ color: "var(--text-muted)", fontSize: 13 }}>{t.galleryEmpty}</div>
      )}

      {isVisualGrid ? (
        <div className="gallery-grid">
          {items.map((msg) => {
            const url = msg.media_filename
              ? buildMediaUrl(chatId, msg.media_filename, mediaOrigin)
              : "";
            const broken = Boolean(failedIds[msg.id]) || !url;
            return (
              <div key={msg.id} className="gallery-thumb-wrap">
                <button
                  type="button"
                  className="gallery-thumb"
                  title={msg.media_filename ?? ""}
                  onClick={() => onOpenLightbox(msg, items)}
                >
                  {broken ? (
                    <div className="gallery-thumb-fallback">
                      <ImageOff size={18} />
                    </div>
                  ) : (
                    <img
                      src={url}
                      alt={msg.media_filename ?? ""}
                      loading="lazy"
                      onError={() =>
                        setFailedIds((prev) => ({ ...prev, [msg.id]: true }))
                      }
                      style={
                        category === "sticker"
                          ? { objectFit: "contain", padding: 6 }
                          : undefined
                      }
                    />
                  )}
                </button>
                <button
                  type="button"
                  className="gallery-jump-btn"
                  title={t.jumpToMessage}
                  aria-label={t.jumpToMessage}
                  onClick={(e) => {
                    e.stopPropagation();
                    onJumpToSeq(msg.seq_id);
                  }}
                >
                  <MessageSquare size={12} />
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        items.map((msg) =>
          category === "video" ? (
            <div key={msg.id} className="panel-card gallery-row-card">
              <button
                type="button"
                className="gallery-row-main"
                onClick={() => onOpenLightbox(msg, items)}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Film size={16} style={{ color: "var(--accent)", flexShrink: 0 }} />
                  <span className="gallery-row-title">{msg.media_filename}</span>
                </div>
                <div className="panel-card-meta">
                  <span>{msg.sender_name ?? ""}</span>
                  <span>{formatDateHeading(msg.date_key, locale)}</span>
                </div>
              </button>
              <button
                type="button"
                className="icon-btn gallery-row-jump"
                title={t.jumpToMessage}
                aria-label={t.jumpToMessage}
                onClick={() => onJumpToSeq(msg.seq_id)}
              >
                <MessageSquare size={14} />
              </button>
            </div>
          ) : (
            <button
              key={msg.id}
              type="button"
              className="panel-card"
              onClick={() => onJumpToSeq(msg.seq_id)}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {category === "audio" && (
                  <Music size={16} style={{ color: "var(--accent)", flexShrink: 0 }} />
                )}
                {category === "document" && (
                  <FileText size={16} style={{ color: "var(--accent)", flexShrink: 0 }} />
                )}
                <span className="gallery-row-title">{msg.media_filename}</span>
              </div>
              <div className="panel-card-meta">
                <span>{msg.sender_name ?? ""}</span>
                <span>{formatDateHeading(msg.date_key, locale)}</span>
              </div>
            </button>
          )
        )
      )}

      {hasMore && (
        <button
          type="button"
          className="btn"
          disabled={loading}
          onClick={() => void loadPage(category, items.length, true)}
        >
          {loading ? t.loading : t.loadMore}
        </button>
      )}
    </>
  );
}
