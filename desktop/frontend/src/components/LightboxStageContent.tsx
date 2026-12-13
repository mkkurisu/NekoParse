import { useEffect, useRef, useState, type MutableRefObject, type SyntheticEvent } from "react";
import { ExternalLink, Music } from "lucide-react";
import { desktopClient } from "../api/desktopClient";
import type { Translations } from "../i18n";
import type { Locale, MessageRecord } from "../types/models";
import { formatDateHeading } from "../utils/format";
import { isEmptyMediaUrl, isVideoFilename } from "../utils/mediaHelpers";
import { AudioPlayer } from "./AudioPlayer";

export type MediaErrorKind = "codec" | "missing" | "empty" | null;
type FallbackPhase = "none" | "converting" | "ready" | "failed";

let ffmpegCheckPromise: Promise<boolean> | null = null;
function checkSystemFFmpeg(): Promise<boolean> {
  if (!ffmpegCheckPromise) {
    ffmpegCheckPromise = desktopClient.hasSystemFFmpeg().catch(() => false);
  }
  return ffmpegCheckPromise;
}

interface LightboxStageContentProps {
  current: MessageRecord;
  url: string;
  transcodeUrl: string;
  zoom: number;
  pan: { x: number; y: number };
  mediaError: MediaErrorKind;
  locale: Locale;
  t: Translations;
  dragRef: MutableRefObject<{ x: number; y: number; px: number; py: number } | null>;
  onError: (kind: Exclude<MediaErrorKind, null>) => void;
  onOpenExternal: () => void;
  onToggleDoubleClickZoom: () => void;
}

export function LightboxStageContent({
  current,
  url,
  transcodeUrl,
  zoom,
  pan,
  mediaError,
  locale,
  t,
  dragRef,
  onError,
  onOpenExternal,
  onToggleDoubleClickZoom,
}: LightboxStageContentProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const unmountingRef = useRef(false);
  const [fallbackPhase, setFallbackPhase] = useState<FallbackPhase>("none");

  useEffect(() => {
    unmountingRef.current = false;
    const el = videoRef.current;
    return () => {
      unmountingRef.current = true;
      if (!el) {
        return;
      }
      el.onerror = null;
      el.pause();
      el.removeAttribute("src");
      el.load();
    };
  }, [current.id]);

  const filename = current.media_filename ?? "";
  const isAudio = current.media_type === "audio";
  const isMp4Gif = current.media_type === "gif" && isVideoFilename(filename);
  const isVideo = current.media_type === "video" || isMp4Gif;

  if (mediaError) {
    const detail =
      mediaError === "empty"
        ? t.mediaEmptyFileDetail
        : mediaError === "codec"
          ? t.videoCodecFallback
          : t.mediaFileMissingDetail;
    return (
      <div className="lightbox-error" onClick={(e) => e.stopPropagation()}>
        <span style={{ fontWeight: 600 }}>{t.mediaUnavailable}</span>
        <span className="lightbox-error-detail">{detail}</span>
        <span style={{ fontSize: 12, opacity: 0.75, wordBreak: "break-all" }}>{filename}</span>
        {mediaError !== "empty" && (
          <button type="button" className="btn btn-accent" onClick={onOpenExternal}>
            <ExternalLink size={15} />
            <span>{t.openInSystemPlayer}</span>
          </button>
        )}
      </div>
    );
  }

  const handleMediaLoadError = () => {
    void isEmptyMediaUrl(url).then((isEmpty) => {
      if (!unmountingRef.current) {
        onError(isEmpty ? "empty" : "missing");
      }
    });
  };

  if (isAudio) {
    return (
      <div className="lightbox-audio-card" onClick={(e) => e.stopPropagation()}>
        <div className="lightbox-audio-header">
          <Music size={20} style={{ color: "var(--accent)", flexShrink: 0 }} />
          <span style={{ fontWeight: 600, fontSize: 13.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {filename}
          </span>
        </div>
        <div className="lightbox-audio-meta">
          <span>{current.sender_name ?? ""}</span>
          <span>{formatDateHeading(current.date_key, locale)}</span>
        </div>
        <AudioPlayer key={current.id} src={url} t={t} autoPlay onError={handleMediaLoadError} />
      </div>
    );
  }

  const triggerCodecFallback = () => {
    if (fallbackPhase === "converting" || fallbackPhase === "ready") {
      setFallbackPhase("failed");
      onError("codec");
      return;
    }
    if (fallbackPhase === "none" && transcodeUrl) {
      void checkSystemFFmpeg().then((hasFFmpeg) => {
        if (unmountingRef.current) {
          return;
        }
        if (hasFFmpeg) {
          setFallbackPhase("converting");
        } else {
          setFallbackPhase("failed");
          onError("codec");
        }
      });
      return;
    }
    onError("codec");
  };

  const handleVideoError = (e: SyntheticEvent<HTMLVideoElement>) => {
    const el = e.currentTarget;
    if (unmountingRef.current || !el.getAttribute("src")) {
      return;
    }
    const code = el.error?.code ?? 0;
    const isCodec = code === 3 || code === 4;
    if (fallbackPhase === "none") {
      void isEmptyMediaUrl(url).then((isEmpty) => {
        if (unmountingRef.current) {
          return;
        }
        if (isEmpty) {
          onError("empty");
        } else if (isCodec) {
          triggerCodecFallback();
        } else {
          onError("missing");
        }
      });
      return;
    }
    if (isCodec) {
      triggerCodecFallback();
      return;
    }
    onError("missing");
  };

  const handleVideoFrameReady = (e: SyntheticEvent<HTMLVideoElement>) => {
    const el = e.currentTarget;
    if (unmountingRef.current || !el.getAttribute("src")) {
      return;
    }
    if (el.videoWidth === 0) {
      el.pause();
      triggerCodecFallback();
      return;
    }
    if (fallbackPhase === "converting") {
      setFallbackPhase("ready");
    }
  };

  if (isVideo) {
    const usingTranscode = fallbackPhase === "converting" || fallbackPhase === "ready";
    return (
      <div className="lightbox-video-wrap" onClick={(e) => e.stopPropagation()}>
        <video
          key={usingTranscode ? `${current.id}-v` : current.id}
          ref={videoRef}
          src={usingTranscode ? transcodeUrl : url}
          controls
          autoPlay
          playsInline
          loop={isMp4Gif}
          muted={isMp4Gif}
          className="lightbox-media"
          onLoadedMetadata={handleVideoFrameReady}
          onLoadedData={handleVideoFrameReady}
          onCanPlay={(e) => {
            if (fallbackPhase === "converting" && e.currentTarget.videoWidth > 0) {
              setFallbackPhase("ready");
            }
          }}
          onError={handleVideoError}
        />
        {fallbackPhase === "converting" && (
          <div className="lightbox-transcoding">
            <span className="feed-spinner" />
            <span>{t.videoTranscoding}</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <img
      key={current.id}
      src={url}
      alt={filename}
      className="lightbox-media"
      draggable={false}
      style={{
        transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
        cursor: zoom > 1 ? "grab" : "zoom-in",
      }}
      onClick={(e) => e.stopPropagation()}
      onError={handleMediaLoadError}
      onDoubleClick={(e) => {
        e.stopPropagation();
        onToggleDoubleClickZoom();
      }}
      onPointerDown={(e) => {
        if (zoom <= 1) {
          return;
        }
        dragRef.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
      }}
    />
  );
}
