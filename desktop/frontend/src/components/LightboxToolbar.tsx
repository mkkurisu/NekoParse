import { ExternalLink, MessageSquare, RotateCcw, X } from "lucide-react";
import type { Translations } from "../i18n";
import type { Locale } from "../types/models";
import { formatNumber } from "../utils/format";

interface LightboxToolbarProps {
  filename: string;
  index: number;
  total: number;
  isZoomableImage: boolean;
  zoom: number;
  locale: Locale;
  t: Translations;
  onJump?: () => void;
  onOpenExternal: () => void;
  onResetZoom: () => void;
  onClose: () => void;
}

export function LightboxToolbar({
  filename,
  index,
  total,
  isZoomableImage,
  zoom,
  locale,
  t,
  onJump,
  onOpenExternal,
  onResetZoom,
  onClose,
}: LightboxToolbarProps) {
  return (
    <div className="lightbox-toolbar" onClick={(e) => e.stopPropagation()}>
      <span className="lightbox-title">
        {filename} ({formatNumber(index + 1, locale)} / {formatNumber(total, locale)})
      </span>
      <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
        {onJump && (
          <button
            type="button"
            className="icon-btn"
            title={t.jumpToMessage}
            aria-label={t.jumpToMessage}
            onClick={onJump}
            style={{ color: "#ffffff" }}
          >
            <MessageSquare size={17} />
          </button>
        )}
        <button
          type="button"
          className="icon-btn"
          title={t.openInSystemPlayer}
          aria-label={t.openInSystemPlayer}
          onClick={onOpenExternal}
          style={{ color: "#ffffff" }}
        >
          <ExternalLink size={17} />
        </button>
        {isZoomableImage && zoom > 1 && (
          <button
            type="button"
            className="icon-btn"
            title={t.lightboxZoomReset}
            aria-label={t.lightboxZoomReset}
            onClick={onResetZoom}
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
          onClick={onClose}
          style={{ color: "#ffffff" }}
        >
          <X size={19} />
        </button>
      </div>
    </div>
  );
}
