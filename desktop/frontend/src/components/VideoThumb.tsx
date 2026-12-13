import { useEffect, useRef, useState } from "react";
import { Film, Play } from "lucide-react";
import { buildThumbUrl } from "../api/desktopClient";
import type { Translations } from "../i18n";
import { enqueueVideoThumb, getCachedVideoThumb } from "../utils/videoThumbQueue";

export type VideoThumbVariant = "bubble" | "gallery-video" | "gallery-gif";

interface VideoThumbProps {
  chatId: string;
  filename: string;
  mediaOrigin: string;
  variant: VideoThumbVariant;
  isGif?: boolean;
  senderName?: string | null;
  t: Translations;
}

export function VideoThumb({
  chatId,
  filename,
  mediaOrigin,
  variant,
  isGif = false,
  senderName,
  t,
}: VideoThumbProps) {
  const key = `${chatId}\0${filename}`;
  const thumbUrl = buildThumbUrl(chatId, filename, mediaOrigin);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);
  const [src, setSrc] = useState<string | null>(() => {
    const cached = getCachedVideoThumb(key);
    return cached && cached !== "failed" ? cached : null;
  });
  const [failed, setFailed] = useState(() => getCachedVideoThumb(key) === "failed");

  useEffect(() => {
    const cached = getCachedVideoThumb(key);
    if (cached === "failed") {
      setSrc(null);
      setFailed(true);
      return;
    }
    if (cached) {
      setSrc(cached);
      setFailed(false);
      return;
    }
    setSrc(thumbUrl || null);
    setFailed(!thumbUrl);
  }, [key, thumbUrl]);

  useEffect(() => {
    const el = hostRef.current;
    if (!el || visible) {
      return;
    }
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "200px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible]);

  const cancelRef = useRef<(() => void) | null>(null);
  useEffect(() => () => cancelRef.current?.(), []);

  const handleImgError = () => {
    if (!visible || failed) {
      return;
    }
    if (src && src.startsWith("data:")) {
      setFailed(true);
      setSrc(null);
      return;
    }
    cancelRef.current?.();
    cancelRef.current = enqueueVideoThumb(
      { key, chatId, filename, mediaOrigin },
      (captured) => {
        if (captured) {
          setSrc(captured);
          setFailed(false);
        } else {
          setSrc(null);
          setFailed(true);
        }
      }
    );
  };

  if (variant === "bubble") {
    if (failed || !src) {
      return (
        <div ref={hostRef} className="media-video-card">
          <Film size={20} style={{ color: "var(--accent)", flexShrink: 0 }} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: 12.5 }}>
              {isGif ? t.gifPreviewLabel : t.videoPreviewLabel}
            </div>
            <div className="media-error-name">{filename}</div>
          </div>
        </div>
      );
    }
    return (
      <div ref={hostRef} className="video-thumb-bubble">
        {visible ? (
          <img
            src={src}
            alt={filename}
            className="video-thumb-img"
            onError={handleImgError}
          />
        ) : (
          <div className="video-thumb-placeholder" />
        )}
        {isGif ? (
          <span className="video-thumb-gif-pill">{t.gifPreviewLabel}</span>
        ) : (
          <span className="video-thumb-play">
            <Play size={22} fill="currentColor" />
          </span>
        )}
      </div>
    );
  }

  return (
    <div ref={hostRef} className="video-thumb-tile">
      {!failed && src && visible ? (
        <img
          src={src}
          alt={filename}
          className="video-thumb-img"
          onError={handleImgError}
        />
      ) : (
        <div className="video-thumb-fallback">
          <Film size={20} style={{ color: "var(--accent)" }} />
        </div>
      )}

      {variant === "gallery-gif" ? (
        <span className="gallery-gif-pill">{t.gifPreviewLabel}</span>
      ) : (
        <>
          <span className="video-thumb-play small">
            <Play size={16} fill="currentColor" />
          </span>
          <div className="gallery-video-overlay">
            <div className="gallery-video-name">{filename}</div>
            {senderName && <div className="gallery-video-sender">{senderName}</div>}
          </div>
        </>
      )}
    </div>
  );
}
