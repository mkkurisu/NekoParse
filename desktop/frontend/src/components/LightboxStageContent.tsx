import { useEffect, useRef, useState, type MutableRefObject, type SyntheticEvent } from "react";
import { ExternalLink, Music } from "lucide-react";
import type { Translations } from "../i18n";
import type { Locale, MessageRecord } from "../types/models";
import { formatDateHeading } from "../utils/format";
import {
  checkSystemFFmpeg,
  mediaErrorDetail,
  probeTranscodeUrl,
  type MediaErrorKind,
} from "../utils/lightboxProbe";
import { isEmptyMediaUrl, isVideoFilename } from "../utils/mediaHelpers";
import { AudioPlayer } from "./AudioPlayer";

export type { MediaErrorKind };
type FallbackPhase = "none" | "converting" | "ready" | "failed";

interface LightboxStageContentProps {
  current: MessageRecord;
  platformOs: string;
  url: string;
  transcodeUrl: string;
  triedTranscodeRef: MutableRefObject<Set<string>>;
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
  platformOs,
  url,
  transcodeUrl,
  triedTranscodeRef,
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
      if (!el) return;
      el.onerror = null;
      el.pause();
      el.removeAttribute("src");
      el.load();
    };
  }, [current.id, fallbackPhase]);

  const filename = current.media_filename ?? "";
  const mediaKey = `${current.chat_id}\0${filename}`;
  const isAudio = current.media_type === "audio";
  const isMp4Gif = current.media_type === "gif" && isVideoFilename(filename);
  const isVideo = current.media_type === "video" || isMp4Gif;

  if (mediaError) {
    return (
      <div className="lightbox-error" onClick={(e) => e.stopPropagation()}>
        <span style={{ fontWeight: 600 }}>{t.mediaUnavailable}</span>
        <span className="lightbox-error-detail">{mediaErrorDetail(mediaError, t)}</span>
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
      if (!unmountingRef.current) onError(isEmpty ? "empty" : "missing");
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
    if (fallbackPhase === "converting" || fallbackPhase === "failed") return;
    if (fallbackPhase === "ready" || triedTranscodeRef.current.has(mediaKey) || !transcodeUrl) {
      setFallbackPhase("failed");
      onError(platformOs === "linux" ? "linux_gstreamer" : "codec");
      return;
    }
    void checkSystemFFmpeg().then((hasFFmpeg) => {
      if (unmountingRef.current) return;
      if (!hasFFmpeg) {
        setFallbackPhase("failed");
        onError("codec");
        return;
      }
      triedTranscodeRef.current.add(mediaKey);
      setFallbackPhase("converting");
      void probeTranscodeUrl(transcodeUrl).then((result) => {
        if (unmountingRef.current) return;
        if (result === "ok") {
          setFallbackPhase("ready");
        } else {
          setFallbackPhase("failed");
          onError(result === "empty" ? "empty" : "transcode_failed");
        }
      });
    });
  };

  const handleVideoError = (e: SyntheticEvent<HTMLVideoElement>) => {
    const el = e.currentTarget;
    if (unmountingRef.current || !el.getAttribute("src")) return;
    const isCodec = (el.error?.code ?? 0) === 3 || (el.error?.code ?? 0) === 4;
    if (fallbackPhase === "none") {
      void isEmptyMediaUrl(url).then((isEmpty) => {
        if (unmountingRef.current) return;
        if (isEmpty) onError("empty");
        else if (isCodec) triggerCodecFallback();
        else onError("missing");
      });
      return;
    }
    if (isCodec) triggerCodecFallback();
    else onError("missing");
  };

  const handleVideoFrameReady = (e: SyntheticEvent<HTMLVideoElement>) => {
    const el = e.currentTarget;
    if (!unmountingRef.current && el.getAttribute("src") && el.videoWidth === 0) {
      el.pause();
      triggerCodecFallback();
    }
  };

  if (isVideo) {
    if (fallbackPhase === "converting") {
      return (
        <div className="lightbox-transcode-card" onClick={(e) => e.stopPropagation()}>
          <span className="feed-spinner" />
          <span>{t.videoTranscoding}</span>
        </div>
      );
    }
    const usingTranscode = fallbackPhase === "ready";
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
          onError={handleVideoError}
        />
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
        if (zoom > 1) dragRef.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
      }}
    />
  );
}
