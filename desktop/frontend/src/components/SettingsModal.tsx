import { useState } from "react";
import { X } from "lucide-react";
import type { Translations } from "../i18n";
import type {
  AppSettings,
  DefaultOpenOrder,
  Locale,
  PageSizeOption,
  ThemeId,
} from "../types/models";
import {
  ACCENT_PRESETS,
  VALID_PAGE_SIZES,
  normalizeHex,
} from "../utils/settings";

const THEMES: readonly ThemeId[] = [
  "liquid-glass",
  "amoled",
  "obsidian",
  "whatsapp-dark",
  "clean-light",
];

const LOCALES: readonly Locale[] = ["tr", "en", "de"];

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  t: Translations;
  onUpdate: (patch: Partial<AppSettings>) => void;
  onClose: () => void;
}

export function SettingsModal({
  open,
  settings,
  t,
  onUpdate,
  onClose,
}: SettingsModalProps) {
  const [draftHex, setDraftHex] = useState(settings.accentColor);

  if (!open) {
    return null;
  }

  const validDraft = normalizeHex(draftHex);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>{t.settingsTitle}</span>
          <button
            type="button"
            className="icon-btn"
            title={t.closePanel}
            aria-label={t.closePanel}
            onClick={onClose}
          >
            <X size={17} />
          </button>
        </div>

        <div className="modal-body">
          <div className="setting-group">
            <span className="setting-label">{t.themeLabel}</span>
            <div className="theme-pills">
              {THEMES.map((id) => (
                <button
                  key={id}
                  type="button"
                  className={`btn ${settings.theme === id ? "btn-accent" : ""}`}
                  onClick={() => onUpdate({ theme: id })}
                >
                  {t.themes[id]}
                </button>
              ))}
            </div>
          </div>

          <div className="setting-group">
            <span className="setting-label">{t.accentColorLabel}</span>
            <div className="swatch-row">
              {ACCENT_PRESETS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={hex}
                  className={`swatch-btn ${
                    settings.accentColor === hex ? "active" : ""
                  }`}
                  style={{ background: hex }}
                  onClick={() => {
                    setDraftHex(hex);
                    onUpdate({ accentColor: hex });
                  }}
                />
              ))}
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 4 }}>
              <input
                type="color"
                aria-label={t.customAccentLabel}
                value={validDraft ?? settings.accentColor}
                onChange={(e) => setDraftHex(e.target.value)}
                style={{ width: 34, height: 30, border: "none", background: "transparent" }}
              />
              <input
                type="text"
                className="text-input"
                aria-label={t.customAccentLabel}
                value={draftHex}
                onChange={(e) => setDraftHex(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-accent"
                disabled={!validDraft}
                onClick={() => {
                  if (validDraft) {
                    setDraftHex(validDraft);
                    onUpdate({ accentColor: validDraft });
                  }
                }}
              >
                {t.apply}
              </button>
            </div>
          </div>

          <div className="setting-group">
            <label
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                cursor: "pointer",
              }}
            >
              <div>
                <div className="setting-label">{t.lowEndModeLabel}</div>
                <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                  {t.lowEndModeDesc}
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.lowEndMode}
                onChange={(e) => onUpdate({ lowEndMode: e.target.checked })}
              />
            </label>
          </div>

          <div className="setting-group">
            <span className="setting-label">{t.languageLabel}</span>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6 }}>
              {LOCALES.map((loc) => (
                <button
                  key={loc}
                  type="button"
                  className={`btn ${settings.locale === loc ? "btn-accent" : ""}`}
                  onClick={() => onUpdate({ locale: loc })}
                >
                  {t.languages[loc]}
                </button>
              ))}
            </div>
          </div>

          <div className="setting-group">
            <span className="setting-label">{t.pageSizeLabel}</span>
            <select
              className="text-input"
              value={settings.pageSize}
              onChange={(e) =>
                onUpdate({ pageSize: Number(e.target.value) as PageSizeOption })
              }
            >
              {VALID_PAGE_SIZES.map((sz) => (
                <option key={sz} value={sz}>
                  {sz}
                </option>
              ))}
            </select>
          </div>

          <div className="setting-group">
            <span className="setting-label">{t.defaultOpenLabel}</span>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
              {(["oldest", "latest"] as readonly DefaultOpenOrder[]).map((ord) => (
                <button
                  key={ord}
                  type="button"
                  className={`btn ${
                    settings.defaultOpenOrder === ord ? "btn-accent" : ""
                  }`}
                  onClick={() => onUpdate({ defaultOpenOrder: ord })}
                >
                  {ord === "oldest" ? t.openOldest : t.openLatest}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
