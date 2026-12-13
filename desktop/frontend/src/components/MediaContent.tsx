import { useEffect, useState } from "react";
import { FileText, Film, ImageOff } from "lucide-react";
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
  const filename = message.media_filename;
  const mediaType = message.media_type;
  const url = filename ? buildMediaUrl(message.chat_id, filename, mediaOrigin) : "";
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [url]);

  if (!filename || !mediaType) {
    return null;
  }

  const renderFallback = () => (
    <div className="media-error-card" title={filename}>
      <ImageOff size={16} style={{ color: "var(--text-muted)", flexShrink: 0 }} />
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 500 }}>{t.mediaUnavailable}</div>
        <div className="media-error-name">{filename}</div>
      </div>
    </div>
  );

  switch (mediaType) {
    case "image":
    case "gif":
      if (failed) {
        return renderFallback();
      }
      return (
        <button
          type="button"
          className="media-img-btn"
          title={t.openMedia}
          onClick={() => onOpenLightbox(message)}
        >
          <img
            src={url}
            alt={filename}
            className="media-img"
            loading="lazy"
            onError={() => setFailed(true)}
          />
        </button>
      );
    case "sticker":
      if (failed) {
        return renderFallback();
      }
      return (
        <button
          type="button"
          className="media-img-btn"
          title={t.openMedia}
          onClick={() => onOpenLightbox(message)}
        >
          <img
            src={url}
            alt={filename}
            className="media-sticker"
            loading="lazy"
            onError={() => setFailed(true)}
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
            <div style={{ fontWeight: 600, fontSize: 12.5 }}>{t.videoPreviewLabel}</div>
            <div className="media-error-name">{filename}</div>
          </div>
        </button>
      );
    case "audio":
      return <AudioPlayer src={url} t={t} />;
    case "document":
      return (
        <a href={url} target="_blank" rel="noreferrer" className="media-doc-link">
          <FileText size={16} style={{ color: "var(--accent)", flexShrink: 0 }} />
          <span
            style={{
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              maxWidth: 250,
            }}
          >
            {filename}
          </span>
        </a>
      );
  }
}
