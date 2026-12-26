import type { WallpaperPattern } from "../types/models";
import { WALLPAPER_TILES, type RenderableWallpaperPattern, type SvgPrimitive, type WallpaperTile } from "./wallpaperTiles";

export { WALLPAPER_TILES, type RenderableWallpaperPattern, type SvgPrimitive, type WallpaperTile };

export const WALLPAPER_PATTERNS: readonly WallpaperPattern[] = [
  "none",
  "neko-doodle",
  "sakura-paws",
  "cyber-grid",
  "manga-halftone",
  "minimal-origami",
];

export const DEFAULT_WALLPAPER_PATTERN: WallpaperPattern = "none";
export const DEFAULT_WALLPAPER_OPACITY = 0.12;
export const MIN_WALLPAPER_OPACITY = 0.02;
export const MAX_WALLPAPER_OPACITY = 0.35;

export function isWallpaperPattern(v: unknown): v is WallpaperPattern {
  return (
    typeof v === "string" &&
    (WALLPAPER_PATTERNS as readonly string[]).includes(v)
  );
}

export function clampWallpaperOpacity(v: unknown): number {
  const num = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(num)) {
    return DEFAULT_WALLPAPER_OPACITY;
  }
  const clamped = Math.min(MAX_WALLPAPER_OPACITY, Math.max(MIN_WALLPAPER_OPACITY, num));
  return Math.round(clamped * 100) / 100;
}
