import { useEffect, useState } from "react";
import { ExternalLink, FileText, ImageOff } from "lucide-react";
import { buildMediaUrl } from "../api/desktopClient";
import type { Translations } from "../i18n";
import type { MessageRecord } from "../types/models";
import { isVideoFilename } from "../utils/mediaHelpers";
import { openMediaExternalWithToast } from "../utils/toast";
import { AudioPlayer } from "./AudioPlayer";
import { VideoThumb } from "./VideoThumb";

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
    case "gif":
      if (isVideoFilename(filename)) {
        return (
          <button
            type="button"
            className="media-img-btn"
            title={t.openMedia}
            onClick={() => onOpenLightbox(message)}
          >
            <VideoThumb
              chatId={message.chat_id}
              filename={filename}
              mediaOrigin={mediaOrigin}
              variant="bubble"
              isGif
              t={t}
            />
          </button>
        );
      }
      if (failed) {
        return renderFallback();
      }
      return (
        <button
          type="button"
          className="media-img-btn media-img-frame"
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
    case "image":
      if (failed) {
        return renderFallback();
      }
      return (
        <button
          type="button"
          className="media-img-btn media-img-frame"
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
          className="media-img-btn"
          title={t.openMedia}
          onClick={() => onOpenLightbox(message)}
        >
          <VideoThumb
            chatId={message.chat_id}
            filename={filename}
            mediaOrigin={mediaOrigin}
            variant="bubble"
            t={t}
          />
        </button>
      );
    case "audio":
      return <AudioPlayer src={url} t={t} />;
    case "document":
      return (
        <button
          type="button"
          className="media-doc-link"
          title={t.openInSystemPlayer}
          onClick={() => void openMediaExternalWithToast(message.chat_id, filename, t)}
        >
          <FileText size={16} style={{ color: "var(--accent)", flexShrink: 0 }} />
          <span
            style={{
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              maxWidth: 230,
            }}
          >
            {filename}
          </span>
          <ExternalLink size={13} style={{ color: "var(--text-secondary)", flexShrink: 0 }} />
        </button>
      );
  }
}
