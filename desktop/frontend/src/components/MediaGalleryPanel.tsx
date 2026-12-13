import { useEffect, useState } from "react";
import { FileText, Film, Music } from "lucide-react";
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

  const loadPage = async (
    cat: GalleryCategory,
    offset: number,
    append: boolean
  ) => {
    setLoading(true);
    try {
      const page = await desktopClient.listMediaGallery(
        chatId,
        cat,
        GALLERY_PAGE_SIZE,
        offset
      );
      setItems((prev) => (append ? [...prev, ...page.items] : page.items));
      setTotal(page.total);
      setHasMore(page.has_more);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setItems([]);
    void loadPage(category, 0, false);
  }, [chatId, category]);

  const isVisualGrid =
    category === "image" || category === "gif" || category === "sticker";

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
        {formatMessage(t.galleryTotal, {
          count: formatNumber(total, locale),
        })}
      </div>

      {!loading && items.length === 0 && (
        <div style={{ color: "var(--text-muted)", fontSize: 13 }}>
          {t.galleryEmpty}
        </div>
      )}

      {isVisualGrid ? (
        <div className="gallery-grid">
          {items.map((msg) => {
            const url = msg.media_filename
              ? buildMediaUrl(chatId, msg.media_filename, mediaOrigin)
              : "";
            return (
              <button
                key={msg.id}
                type="button"
                className="gallery-thumb"
                title={msg.media_filename ?? ""}
                onClick={() => onOpenLightbox(msg, items)}
              >
                <img
                  src={url}
                  alt={msg.media_filename ?? ""}
                  loading="lazy"
                  style={
                    category === "sticker" ? { objectFit: "contain", padding: 6 } : undefined
                  }
                />
              </button>
            );
          })}
        </div>
      ) : (
        items.map((msg) => (
          <button
            key={msg.id}
            type="button"
            className="panel-card"
            onClick={() => {
              if (category === "video") {
                onOpenLightbox(msg, items);
              } else {
                onJumpToSeq(msg.seq_id);
              }
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {category === "video" && (
                <Film size={16} style={{ color: "var(--accent)", flexShrink: 0 }} />
              )}
              {category === "audio" && (
                <Music size={16} style={{ color: "var(--accent)", flexShrink: 0 }} />
              )}
              {category === "document" && (
                <FileText size={16} style={{ color: "var(--accent)", flexShrink: 0 }} />
              )}
              <span
                style={{
                  fontSize: 12.5,
                  fontWeight: 500,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {msg.media_filename}
              </span>
            </div>
            <div className="panel-card-meta">
              <span>{msg.sender_name ?? ""}</span>
              <span>{formatDateHeading(msg.date_key, locale)}</span>
            </div>
          </button>
        ))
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
