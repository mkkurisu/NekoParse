import { FileText, Film } from "lucide-react";
import { buildMediaUrl } from "../api/desktopClient";
import type { Translations } from "../i18n";
import type { MessageRecord } from "../types/models";
import { AudioPlayer } from "./AudioPlayer";

interface MediaContentProps {
  message: MessageRecord;
  mediaOrigin: string;
  t: Translations;
  onOpenLightbox: (msg: MessageRecord) => void;
}

export function MediaContent({
  message,
  mediaOrigin,
  t,
  onOpenLightbox,
}: MediaContentProps) {
  if (!message.media_filename || !message.media_type) {
    return null;
  }

  const url = buildMediaUrl(message.chat_id, message.media_filename, mediaOrigin);

  switch (message.media_type) {
    case "image":
    case "gif":
      return (
        <button
          type="button"
          className="media-img-btn"
          title={t.openMedia}
          onClick={() => onOpenLightbox(message)}
        >
          <img
            src={url}
            alt={message.media_filename}
            className="media-img"
            loading="lazy"
          />
        </button>
      );
    case "sticker":
      return (
        <button
          type="button"
          className="media-img-btn"
          title={t.openMedia}
          onClick={() => onOpenLightbox(message)}
        >
          <img
            src={url}
            alt={message.media_filename}
            className="media-sticker"
            loading="lazy"
          />
        </button>
      );
    case "video":
      return (
        <button
          type="button"
          className="media-video-card"
          title={t.openMedia}
          onClick={() => onOpenLightbox(message)}
        >
          <Film size={20} style={{ color: "var(--accent)", flexShrink: 0 }} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: 12.5 }}>
              {t.videoPreviewLabel}
            </div>
            <div
              style={{
                fontSize: 11.5,
                color: "var(--text-secondary)",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {message.media_filename}
            </div>
          </div>
        </button>
      );
    case "audio":
      return <AudioPlayer src={url} t={t} />;
    case "document":
      return (
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="media-doc-link"
        >
          <FileText size={16} style={{ color: "var(--accent)", flexShrink: 0 }} />
          <span
            style={{
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              maxWidth: 250,
            }}
          >
            {message.media_filename}
          </span>
        </a>
      );
  }
}
