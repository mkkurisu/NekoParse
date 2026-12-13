import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buildMediaUrl, desktopClient } from "../api/desktopClient";
import type { Translations } from "../i18n";
import type { Locale, MessageRecord } from "../types/models";
import type { LightboxLoadMoreResult } from "../utils/mediaHelpers";
import { isVideoFilename } from "../utils/mediaHelpers";
import { LightboxStageContent, type MediaErrorKind } from "./LightboxStageContent";
import { LightboxToolbar } from "./LightboxToolbar";

interface LightboxProps {
  items: MessageRecord[];
  index: number;
  total?: number;
  hasMore?: boolean;
  mediaOrigin: string;
  locale: Locale;
  t: Translations;
  onIndexChange: (next: number) => void;
  onLoadMore?: () => Promise<LightboxLoadMoreResult | null>;
  onJumpToSeq?: (seq: number) => void;
  onClose: () => void;
}

export function Lightbox({
  items,
  index,
  total,
  hasMore = false,
  mediaOrigin,
  locale,
  t,
  onIndexChange,
  onLoadMore,
  onJumpToSeq,
  onClose,
}: LightboxProps) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [mediaError, setMediaError] = useState<MediaErrorKind>(null);
  const dragRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const releasingRef = useRef(false);
  const loadingMoreRef = useRef(false);

  const current = items[index];
  const displayTotal = Math.max(total ?? items.length, items.length);

  const releaseVideo = useCallback(() => {
    const v = videoRef.current;
    if (!v) {
      return;
    }
    releasingRef.current = true;
    v.onerror = null;
    v.pause();
    v.removeAttribute("src");
    v.load();
  }, []);

  const resetZoom = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    releasingRef.current = false;
    resetZoom();
    setMediaError(null);
    return () => {
      releaseVideo();
    };
  }, [index, releaseVideo, resetZoom]);

  const requestMore = useCallback(async () => {
    if (!hasMore || !onLoadMore || loadingMoreRef.current) {
      return null;
    }
    loadingMoreRef.current = true;
    try {
      return await onLoadMore();
    } finally {
      loadingMoreRef.current = false;
    }
  }, [hasMore, onLoadMore]);

  useEffect(() => {
    if (hasMore && onLoadMore && index >= items.length - 5) {
      void requestMore();
    }
  }, [hasMore, index, items.length, onLoadMore, requestMore]);

  const handleClose = useCallback(() => {
    releaseVideo();
    onClose();
  }, [onClose, releaseVideo]);

  const goPrev = useCallback(() => {
    if (index <= 0) {
      return;
    }
    releaseVideo();
    onIndexChange(index - 1);
  }, [index, onIndexChange, releaseVideo]);

  const goNext = useCallback(async () => {
    if (index < items.length - 1) {
      releaseVideo();
      onIndexChange(index + 1);
      return;
    }
    if (hasMore && onLoadMore) {
      const res = await requestMore();
      if (res && res.items.length > index + 1) {
        releaseVideo();
        onIndexChange(index + 1);
      }
    }
  }, [hasMore, index, items.length, onIndexChange, onLoadMore, releaseVideo, requestMore]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleClose();
      } else if (e.key === "ArrowLeft") {
        goPrev();
      } else if (e.key === "ArrowRight") {
        void goNext();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goNext, goPrev, handleClose]);

  if (!current || !current.media_filename) {
    return null;
  }

  const filename = current.media_filename;
  const url = buildMediaUrl(current.chat_id, filename, mediaOrigin);
  const isZoomableImage =
    current.media_type !== "audio" &&
    current.media_type !== "video" &&
    !(current.media_type === "gif" && isVideoFilename(filename));

  const openExternal = () => {
    void desktopClient.openMediaExternal(current.chat_id, filename);
  };

  return (
    <div className="lightbox-backdrop" onClick={handleClose}>
      <LightboxToolbar
        filename={filename}
        index={index}
        total={displayTotal}
        isZoomableImage={isZoomableImage}
        zoom={zoom}
        locale={locale}
        t={t}
        onJump={
          onJumpToSeq
            ? () => {
                const seq = current.seq_id;
                handleClose();
                onJumpToSeq(seq);
              }
            : undefined
        }
        onOpenExternal={openExternal}
        onResetZoom={resetZoom}
        onClose={handleClose}
      />

      <div
        className="lightbox-stage"
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            handleClose();
          }
        }}
        onWheel={(e) => {
          if (!isZoomableImage || mediaError) {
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
              goPrev();
            }}
          >
            <ChevronLeft size={22} />
          </button>
        )}

        <LightboxStageContent
          current={current}
          url={url}
          zoom={zoom}
          pan={pan}
          mediaError={mediaError}
          locale={locale}
          t={t}
          videoRef={videoRef}
          releasingRef={releasingRef}
          dragRef={dragRef}
          onError={(kind) => setMediaError(kind)}
          onOpenExternal={openExternal}
          onToggleDoubleClickZoom={() => {
            if (zoom > 1) {
              resetZoom();
            } else {
              setZoom(2.5);
            }
          }}
        />

        {(index < items.length - 1 || (hasMore && Boolean(onLoadMore))) && (
          <button
            type="button"
            className="lightbox-nav next"
            title={t.lightboxNext}
            aria-label={t.lightboxNext}
            onClick={(e) => {
              e.stopPropagation();
              void goNext();
            }}
          >
            <ChevronRight size={22} />
          </button>
        )}
      </div>
    </div>
  );
}
