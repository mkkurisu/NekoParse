import type { Translations } from "../i18n";
import type { ImportProgress } from "../types/models";

interface ImportProgressBannerProps {
  progress: ImportProgress | null;
  error: string | null;
  t: Translations;
  onDismissError: () => void;
}

export function ImportProgressBanner({
  progress,
  error,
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

  return (
    <div className="import-banner">
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5 }}>
        <span style={{ fontWeight: 600 }}>{label}</span>
        {progress.total > 0 && <span>{pct}%</span>}
      </div>
      <div className="progress-track">
        <div className="progress-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
