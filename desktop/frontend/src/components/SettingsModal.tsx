import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { desktopClient } from "../api/desktopClient";
import type { Translations } from "../i18n";
import type {
  AppSettings,
  DefaultOpenOrder,
  Locale,
  ThemeId,
} from "../types/models";
import {
  ACCENT_PRESETS,
  VALID_PAGE_SIZES,
  normalizeHex,
} from "../utils/settings";
import { ToggleSwitchRow } from "./ToggleSwitchRow";
import { WallpaperPicker } from "./WallpaperPicker";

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
  platformOs: string;
  settings: AppSettings;
  t: Translations;
  onUpdate: (patch: Partial<AppSettings>) => void;
  onClose: () => void;
}

export function SettingsModal({
  open,
  platformOs,
  settings,
  t,
  onUpdate,
  onClose,
}: SettingsModalProps) {
  const [draftHex, setDraftHex] = useState(settings.accentColor);
  const [linuxTranslucent, setLinuxTranslucent] = useState(false);

  useEffect(() => {
    if (!open || platformOs !== "linux") {
      return;
    }
    let cancelled = false;
    void desktopClient
      .getLinuxWindowTranslucency()
      .then((enabled) => {
        if (!cancelled) {
          setLinuxTranslucent(Boolean(enabled));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, platformOs]);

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
            <div className="accent-custom-row">
              <input
                type="color"
                className="accent-color-picker"
                aria-label={t.customAccentLabel}
                value={validDraft ?? settings.accentColor}
                onChange={(e) => setDraftHex(e.target.value)}
              />
              <input
                type="text"
                className="text-input accent-hex-input"
                maxLength={7}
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

          <ToggleSwitchRow
            label={t.lowEndModeLabel}
            description={t.lowEndModeDesc}
            checked={settings.lowEndMode}
            onToggle={() => onUpdate({ lowEndMode: !settings.lowEndMode })}
          />

          <WallpaperPicker
            pattern={settings.wallpaperPattern}
            opacity={settings.wallpaperOpacity}
            t={t}
            onChangePattern={(wallpaperPattern) => onUpdate({ wallpaperPattern })}
            onChangeOpacity={(wallpaperOpacity) => onUpdate({ wallpaperOpacity })}
          />

          {platformOs === "linux" && (
            <ToggleSwitchRow
              label={t.linuxTranslucencyLabel}
              description={t.linuxTranslucencyDesc}
              checked={linuxTranslucent}
              onToggle={() => {
                const next = !linuxTranslucent;
                setLinuxTranslucent(next);
                void desktopClient.setLinuxWindowTranslucency(next).catch(() => {
                  setLinuxTranslucent(!next);
                });
              }}
            />
          )}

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
            <div className="page-size-pills">
              {VALID_PAGE_SIZES.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  className={`btn ${settings.pageSize === sz ? "btn-accent" : ""}`}
                  onClick={() => onUpdate({ pageSize: sz })}
                >
                  {sz}
                </button>
              ))}
            </div>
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
