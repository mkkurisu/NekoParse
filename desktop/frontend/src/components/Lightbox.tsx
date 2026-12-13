import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, MessageSquare, RotateCcw, X } from "lucide-react";
import { buildMediaUrl } from "../api/desktopClient";
import type { Translations } from "../i18n";
import type { MessageRecord } from "../types/models";

interface LightboxProps {
  items: MessageRecord[];
  index: number;
  mediaOrigin: string;
  t: Translations;
  onIndexChange: (next: number) => void;
  onJumpToSeq?: (seq: number) => void;
  onClose: () => void;
}

export function Lightbox({
  items,
  index,
  mediaOrigin,
  t,
  onIndexChange,
  onJumpToSeq,
  onClose,
}: LightboxProps) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [mediaError, setMediaError] = useState(false);
  const dragRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const current = items[index];

  const releaseVideo = useCallback(() => {
    const v = videoRef.current;
    if (!v) {
      return;
    }
    v.pause();
    v.removeAttribute("src");
    v.load();
  }, []);

  const resetZoom = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    resetZoom();
    setMediaError(false);
    return () => {
      releaseVideo();
    };
  }, [index, releaseVideo, resetZoom]);

  const handleClose = useCallback(() => {
    releaseVideo();
    onClose();
  }, [onClose, releaseVideo]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleClose();
      } else if (e.key === "ArrowLeft" && index > 0) {
        releaseVideo();
        onIndexChange(index - 1);
      } else if (e.key === "ArrowRight" && index < items.length - 1) {
        releaseVideo();
        onIndexChange(index + 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleClose, index, items.length, onIndexChange, releaseVideo]);

  if (!current || !current.media_filename) {
    return null;
  }

  const url = buildMediaUrl(current.chat_id, current.media_filename, mediaOrigin);
  const isVideo = current.media_type === "video";

  return (
    <div className="lightbox-backdrop" onClick={handleClose}>
      <div className="lightbox-toolbar" onClick={(e) => e.stopPropagation()}>
        <span style={{ fontSize: 13, fontWeight: 500 }}>
          {current.media_filename} ({index + 1}/{items.length})
        </span>
        <div style={{ display: "flex", gap: 6 }}>
          {onJumpToSeq && (
            <button
              type="button"
              className="icon-btn"
              title={t.jumpToMessage}
              aria-label={t.jumpToMessage}
              onClick={() => {
                const seq = current.seq_id;
                handleClose();
                onJumpToSeq(seq);
              }}
              style={{ color: "#ffffff" }}
            >
              <MessageSquare size={17} />
            </button>
          )}
          {!isVideo && zoom > 1 && (
            <button
              type="button"
              className="icon-btn"
              title={t.lightboxZoomReset}
              aria-label={t.lightboxZoomReset}
              onClick={resetZoom}
              style={{ color: "#ffffff" }}
            >
              <RotateCcw size={17} />
            </button>
          )}
          <button
            type="button"
            className="icon-btn"
            title={t.lightboxClose}
            aria-label={t.lightboxClose}
            onClick={handleClose}
            style={{ color: "#ffffff" }}
          >
            <X size={19} />
          </button>
        </div>
      </div>

      <div
        className="lightbox-stage"
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            handleClose();
          }
        }}
        onWheel={(e) => {
          if (isVideo || mediaError) {
            return;
          }
          e.preventDefault();
          setZoom((prev) => {
            const next = Math.min(5, Math.max(1, prev + (e.deltaY < 0 ? 0.3 : -0.3)));
            if (next === 1) {
              setPan({ x: 0, y: 0 });
            }
            return next;
          });
        }}
        onPointerMove={(e) => {
          const d = dragRef.current;
          if (!d || zoom <= 1) {
            return;
          }
          setPan({ x: d.px + (e.clientX - d.x), y: d.py + (e.clientY - d.y) });
        }}
        onPointerUp={() => {
          dragRef.current = null;
        }}
      >
        {index > 0 && (
          <button
            type="button"
            className="lightbox-nav prev"
            title={t.lightboxPrev}
            aria-label={t.lightboxPrev}
            onClick={(e) => {
              e.stopPropagation();
              releaseVideo();
              onIndexChange(index - 1);
            }}
          >
            <ChevronLeft size={22} />
          </button>
        )}

        {mediaError ? (
          <div className="lightbox-error" onClick={(e) => e.stopPropagation()}>
            <span>{t.mediaUnavailable}</span>
            <span style={{ fontSize: 12, opacity: 0.75 }}>{current.media_filename}</span>
          </div>
        ) : isVideo ? (
          <video
            key={url}
            ref={videoRef}
            src={url}
            controls
            autoPlay
            className="lightbox-media"
            onClick={(e) => e.stopPropagation()}
            onError={() => setMediaError(true)}
          />
        ) : (
          <img
            src={url}
            alt={current.media_filename}
            className="lightbox-media"
            draggable={false}
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              cursor: zoom > 1 ? "grab" : "zoom-in",
            }}
            onClick={(e) => e.stopPropagation()}
            onError={() => setMediaError(true)}
            onDoubleClick={(e) => {
              e.stopPropagation();
              if (zoom > 1) {
                resetZoom();
              } else {
                setZoom(2.5);
              }
            }}
            onPointerDown={(e) => {
              if (zoom <= 1) {
                return;
              }
              dragRef.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
            }}
          />
        )}

        {index < items.length - 1 && (
          <button
            type="button"
            className="lightbox-nav next"
            title={t.lightboxNext}
            aria-label={t.lightboxNext}
            onClick={(e) => {
              e.stopPropagation();
              releaseVideo();
              onIndexChange(index + 1);
            }}
          >
            <ChevronRight size={22} />
          </button>
        )}
      </div>
    </div>
  );
}
