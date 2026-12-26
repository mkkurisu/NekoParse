import type { Translations } from "../i18n";
import type { WallpaperPattern } from "../types/models";
import {
  MAX_WALLPAPER_OPACITY,
  MIN_WALLPAPER_OPACITY,
  WALLPAPER_PATTERNS,
  clampWallpaperOpacity,
} from "../utils/wallpaperPatterns";
import { ChatWallpaper } from "./ChatWallpaper";

interface WallpaperPickerProps {
  pattern: WallpaperPattern;
  opacity: number;
  t: Translations;
  onChangePattern: (pattern: WallpaperPattern) => void;
  onChangeOpacity: (opacity: number) => void;
}

export function WallpaperPicker({
  pattern,
  opacity,
  t,
  onChangePattern,
  onChangeOpacity,
}: WallpaperPickerProps) {
  const safeOpacity = clampWallpaperOpacity(opacity);
  const percent = Math.round(safeOpacity * 100);
  const isNone = pattern === "none";

  return (
    <div className="setting-group">
      <span className="setting-label">{t.wallpaperLabel}</span>
      <div className="wallpaper-grid" role="radiogroup" aria-label={t.wallpaperLabel}>
        {WALLPAPER_PATTERNS.map((id) => {
          const selected = pattern === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={selected}
              className={`wallpaper-card ${selected ? "selected" : ""}`}
              onClick={() => onChangePattern(id)}
            >
              <span className="wallpaper-preview" aria-hidden="true">
                {id === "none" ? (
                  <span className="wallpaper-preview-none">—</span>
                ) : (
                  <ChatWallpaper
                    idPrefix={`preview-${id}`}
                    pattern={id}
                    opacity={Math.max(safeOpacity, 0.22)}
                    className="wallpaper-preview-svg"
                  />
                )}
              </span>
              <span className="wallpaper-card-label">{t.wallpaperPatterns[id]}</span>
            </button>
          );
        })}
      </div>

      <div className={`wallpaper-opacity-row ${isNone ? "disabled" : ""}`}>
        <label className="wallpaper-opacity-label" htmlFor="wallpaper-opacity-slider">
          <span>{t.wallpaperOpacityLabel}</span>
          <span className="wallpaper-opacity-value">{percent}%</span>
        </label>
        <input
          id="wallpaper-opacity-slider"
          type="range"
          className="wallpaper-range"
          min={MIN_WALLPAPER_OPACITY}
          max={MAX_WALLPAPER_OPACITY}
          step={0.01}
          value={safeOpacity}
          disabled={isNone}
          onChange={(e) => onChangeOpacity(clampWallpaperOpacity(e.target.valueAsNumber))}
        />
      </div>
    </div>
  );
}
