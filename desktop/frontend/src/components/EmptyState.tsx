import { FileArchive, FolderOpen } from "lucide-react";
import brandImg from "../assets/nekoparse-brand.png";
import type { Translations } from "../i18n";

interface EmptyStateProps {
  importing: boolean;
  t: Translations;
  onImportZip: () => void;
  onImportFolder: () => void;
}

export function EmptyState({
  importing,
  t,
  onImportZip,
  onImportFolder,
}: EmptyStateProps) {
  return (
    <div className="empty-state">
      <img src={brandImg} alt={t.appName} className="empty-brand-img" />
      <h1>{t.welcomeTitle}</h1>
      <p>{t.welcomeSubtitle}</p>
      <div className="empty-actions">
        <button
          type="button"
          className="btn btn-accent"
          disabled={importing}
          onClick={onImportZip}
        >
          <FileArchive size={16} />
          <span>{t.importZip}</span>
        </button>
        <button
          type="button"
          className="btn"
          disabled={importing}
          onClick={onImportFolder}
        >
          <FolderOpen size={16} />
          <span>{t.importFolder}</span>
        </button>
      </div>
    </div>
  );
}
