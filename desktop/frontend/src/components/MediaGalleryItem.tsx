import { ExternalLink, FileText, Film, ImageOff, MessageSquare, Music } from "lucide-react";
import { buildMediaUrl } from "../api/desktopClient";
import type { Translations } from "../i18n";
import type { GalleryCategory, Locale, MessageRecord } from "../types/models";
import { formatDateHeading } from "../utils/format";
import { isVideoFilename } from "../utils/mediaHelpers";

interface VisualTileProps {
  msg: MessageRecord;
  chatId: string;
  category: GalleryCategory;
  mediaOrigin: string;
  broken: boolean;
  t: Translations;
  onImageError: (id: number) => void;
  onOpen: (msg: MessageRecord) => void;
  onJump: (seq: number) => void;
}

export function GalleryVisualTile({
  msg,
  chatId,
  category,
  mediaOrigin,
  broken,
  t,
  onImageError,
  onOpen,
  onJump,
}: VisualTileProps) {
  const filename = msg.media_filename ?? "";
  const url = filename ? buildMediaUrl(chatId, filename, mediaOrigin) : "";
  const isMp4Gif = category === "gif" && isVideoFilename(filename);

  return (
    <div className="gallery-thumb-wrap">
      <button
        type="button"
        className="gallery-thumb"
        title={filename}
        onClick={() => onOpen(msg)}
      >
        {isMp4Gif ? (
          <div className="gallery-gif-tile">
            <Film size={18} style={{ color: "var(--accent)" }} />
            <span className="gallery-gif-badge">{t.gifPreviewLabel}</span>
          </div>
        ) : broken || !url ? (
          <div className="gallery-thumb-fallback">
            <ImageOff size={18} />
          </div>
        ) : (
          <img
            src={url}
            alt={filename}
            loading="lazy"
            onError={() => onImageError(msg.id)}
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
          onJump(msg.seq_id);
        }}
      >
        <MessageSquare size={12} />
      </button>
    </div>
  );
}

interface ListRowProps {
  msg: MessageRecord;
  category: GalleryCategory;
  locale: Locale;
  t: Translations;
  onPrimaryAction: (msg: MessageRecord) => void;
  onJump: (seq: number) => void;
}

export function GalleryListRow({
  msg,
  category,
  locale,
  t,
  onPrimaryAction,
  onJump,
}: ListRowProps) {
  const filename = msg.media_filename ?? "";
  return (
    <div className="panel-card gallery-row-card">
      <button
        type="button"
        className="gallery-row-main"
        title={category === "document" ? t.openInSystemPlayer : t.openMedia}
        onClick={() => onPrimaryAction(msg)}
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
          <span className="gallery-row-title">{filename}</span>
          {category === "document" && (
            <ExternalLink
              size={13}
              style={{ color: "var(--text-secondary)", flexShrink: 0 }}
            />
          )}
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
        onClick={() => onJump(msg.seq_id)}
      >
        <MessageSquare size={14} />
      </button>
    </div>
  );
}
