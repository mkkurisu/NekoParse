import brandImg from "../assets/nekoparse-brand.png";
import zippiOpenGif from "../assets/zippi_the_neko_zip_open.gif";
import zippiParseGif from "../assets/zippi_the_neko_zip_parse.gif";
import type { Translations } from "../i18n";
import type { ImportProgress } from "../types/models";

interface ImportProgressBannerProps {
  progress: ImportProgress | null;
  error: string | null;
  lowEndMode: boolean;
  t: Translations;
  onDismissError: () => void;
}

function isArchiveOpenStage(stage: string): boolean {
  const s = stage.trim().toLowerCase();
  if (
    s === "preparing" ||
    s === "extracting" ||
    s === "extract" ||
    s === "open" ||
    s === "opening" ||
    s === "scanning" ||
    s === "copying"
  ) {
    return true;
  }
  return (
    s.startsWith("extract") ||
    s.startsWith("open") ||
    s.startsWith("scan") ||
    s.startsWith("prepar")
  );
}

export function ImportProgressBanner({
  progress,
  error,
  lowEndMode,
  t,
  onDismissError,
}: ImportProgressBannerProps) {
  if (!progress && !error) {
    return null;
  }

  if (error) {
    return (
      <div className="import-banner" role="alert">
        <div style={{ fontSize: 12.5, color: "#f87171", fontWeight: 600 }}>
          {error}
        </div>
        <button type="button" className="btn" onClick={onDismissError}>
          {t.closePanel}
        </button>
      </div>
    );
  }

  if (!progress) {
    return null;
  }

  const stageKey = progress.stage as keyof Translations["importStages"];
  const label = t.importStages[stageKey] ?? progress.message;
  const pct =
    progress.total > 0
      ? Math.min(100, Math.round((progress.current / progress.total) * 100))
      : 100;
  const mascotSrc = lowEndMode
    ? brandImg
    : isArchiveOpenStage(progress.stage)
      ? zippiOpenGif
      : zippiParseGif;

  return (
    <div className="import-banner">
      <div className="import-banner-row">
        <img
          src={mascotSrc}
          alt={lowEndMode ? t.appName : t.mascotAlt}
          className="import-banner-mascot"
          draggable={false}
        />
        <div className="import-banner-content">
          <div className="import-banner-header">
            <span className="import-banner-label">{label}</span>
            {progress.total > 0 && <span>{pct}%</span>}
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>
    </div>
  );
}
