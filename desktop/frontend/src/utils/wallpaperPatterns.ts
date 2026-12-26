import type { WallpaperPattern } from "../types/models";

export const WALLPAPER_PATTERNS: readonly WallpaperPattern[] = [
  "none",
  "neko-doodle",
  "sakura-paws",
  "cyber-grid",
  "manga-halftone",
  "minimal-origami",
];

export const DEFAULT_WALLPAPER_PATTERN: WallpaperPattern = "none";
export const DEFAULT_WALLPAPER_OPACITY = 0.08;
export const MIN_WALLPAPER_OPACITY = 0.02;
export const MAX_WALLPAPER_OPACITY = 0.25;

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

export type SvgPrimitive =
  | {
      tag: "path";
      d: string;
      stroke?: boolean;
      fill?: boolean;
      strokeWidth?: number;
      opacity?: number;
    }
  | {
      tag: "circle";
      cx: number;
      cy: number;
      r: number;
      stroke?: boolean;
      fill?: boolean;
      strokeWidth?: number;
      opacity?: number;
    }
  | {
      tag: "line";
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      strokeWidth?: number;
      opacity?: number;
    }
  | {
      tag: "polygon";
      points: string;
      stroke?: boolean;
      fill?: boolean;
      strokeWidth?: number;
      opacity?: number;
    }
  | {
      tag: "rect";
      x: number;
      y: number;
      width: number;
      height: number;
      rx?: number;
      stroke?: boolean;
      fill?: boolean;
      strokeWidth?: number;
      opacity?: number;
    };

export interface WallpaperTile {
  width: number;
  height: number;
  nodes: readonly SvgPrimitive[];
}

export type RenderableWallpaperPattern = Exclude<WallpaperPattern, "none">;

export const WALLPAPER_TILES: Record<RenderableWallpaperPattern, WallpaperTile> = {
  "neko-doodle": {
    width: 120,
    height: 120,
    nodes: [
      { tag: "path", d: "M22 44 L22 26 L32 35 Q38 33 44 35 L54 26 L54 44 Q54 57 38 57 Q22 57 22 44 Z", stroke: true, strokeWidth: 1.8 },
      { tag: "circle", cx: 32, cy: 43, r: 1.6, fill: true },
      { tag: "circle", cx: 44, cy: 43, r: 1.6, fill: true },
      { tag: "path", d: "M35 48 Q38 51 41 48", stroke: true, strokeWidth: 1.4 },
      { tag: "line", x1: 14, y1: 45, x2: 24, y2: 46, strokeWidth: 1.2 },
      { tag: "line", x1: 15, y1: 50, x2: 24, y2: 49, strokeWidth: 1.2 },
      { tag: "line", x1: 52, y1: 46, x2: 62, y2: 45, strokeWidth: 1.2 },
      { tag: "line", x1: 52, y1: 49, x2: 61, y2: 50, strokeWidth: 1.2 },
      { tag: "circle", cx: 88, cy: 84, r: 7, stroke: true, strokeWidth: 1.6 },
      { tag: "circle", cx: 88, cy: 85, r: 1.8, fill: true },
      { tag: "path", d: "M82 90 Q88 94 94 90", stroke: true, strokeWidth: 1.3 },
      { tag: "path", d: "M94 22 L96 27 L101 29 L96 31 L94 36 L92 31 L87 29 L92 27 Z", stroke: true, strokeWidth: 1.3 },
      { tag: "path", d: "M28 84 L29.5 88 L33.5 89.5 L29.5 91 L28 95 L26.5 91 L22.5 89.5 L26.5 88 Z", fill: true, opacity: 0.7 },
    ],
  },
  "sakura-paws": {
    width: 112,
    height: 112,
    nodes: [
      { tag: "path", d: "M28 16 C23 16 21 22 25 26 C21 29 22 35 28 34 C30 39 36 39 36 33 C42 35 44 29 39 26 C44 22 41 16 35 19 C33 15 30 15 28 16 Z", stroke: true, strokeWidth: 1.5 },
      { tag: "circle", cx: 32, cy: 26, r: 2.2, fill: true },
      { tag: "circle", cx: 82, cy: 82, r: 6.5, fill: true, opacity: 0.75 },
      { tag: "circle", cx: 73, cy: 73, r: 3.1, fill: true, opacity: 0.75 },
      { tag: "circle", cx: 80, cy: 69, r: 3.1, fill: true, opacity: 0.75 },
      { tag: "circle", cx: 88, cy: 70, r: 3.1, fill: true, opacity: 0.75 },
      { tag: "circle", cx: 93, cy: 76, r: 2.9, fill: true, opacity: 0.75 },
      { tag: "path", d: "M84 26 C89 22 95 27 90 32 C86 35 81 30 84 26 Z", stroke: true, strokeWidth: 1.4, opacity: 0.85 },
      { tag: "path", d: "M22 82 C27 78 33 83 28 88 C24 91 19 86 22 82 Z", stroke: true, strokeWidth: 1.4, opacity: 0.85 },
      { tag: "circle", cx: 56, cy: 56, r: 1.8, fill: true, opacity: 0.6 },
      { tag: "circle", cx: 12, cy: 52, r: 1.3, fill: true, opacity: 0.5 },
      { tag: "circle", cx: 100, cy: 48, r: 1.3, fill: true, opacity: 0.5 },
    ],
  },
  "cyber-grid": {
    width: 64,
    height: 64,
    nodes: [
      { tag: "path", d: "M64 0 L0 0 0 64", stroke: true, strokeWidth: 0.9, opacity: 0.75 },
      { tag: "line", x1: 32, y1: 0, x2: 32, y2: 64, strokeWidth: 0.5, opacity: 0.35 },
      { tag: "line", x1: 0, y1: 32, x2: 64, y2: 32, strokeWidth: 0.5, opacity: 0.35 },
      { tag: "path", d: "M0 6 L0 0 L6 0", stroke: true, strokeWidth: 1.6 },
      { tag: "path", d: "M58 64 L64 64 L64 58", stroke: true, strokeWidth: 1.6 },
      { tag: "circle", cx: 32, cy: 32, r: 1.6, fill: true, opacity: 0.9 },
      { tag: "rect", x: 14, y: 14, width: 4, height: 4, stroke: true, strokeWidth: 0.9, opacity: 0.5 },
      { tag: "rect", x: 46, y: 46, width: 4, height: 4, stroke: true, strokeWidth: 0.9, opacity: 0.5 },
    ],
  },
  "manga-halftone": {
    width: 48,
    height: 48,
    nodes: [
      { tag: "circle", cx: 6, cy: 6, r: 2.2, fill: true },
      { tag: "circle", cx: 30, cy: 6, r: 1.4, fill: true, opacity: 0.8 },
      { tag: "circle", cx: 18, cy: 18, r: 2.6, fill: true },
      { tag: "circle", cx: 42, cy: 18, r: 1.6, fill: true, opacity: 0.8 },
      { tag: "circle", cx: 6, cy: 30, r: 1.4, fill: true, opacity: 0.8 },
      { tag: "circle", cx: 30, cy: 30, r: 2.4, fill: true },
      { tag: "circle", cx: 18, cy: 42, r: 1.6, fill: true, opacity: 0.8 },
      { tag: "circle", cx: 42, cy: 42, r: 2.2, fill: true },
      { tag: "circle", cx: 18, cy: 6, r: 0.9, fill: true, opacity: 0.45 },
      { tag: "circle", cx: 42, cy: 6, r: 0.9, fill: true, opacity: 0.45 },
      { tag: "circle", cx: 6, cy: 18, r: 0.9, fill: true, opacity: 0.45 },
      { tag: "circle", cx: 30, cy: 18, r: 0.9, fill: true, opacity: 0.45 },
    ],
  },
  "minimal-origami": {
    width: 96,
    height: 96,
    nodes: [
      { tag: "polygon", points: "24,8 42,26 24,44 6,26", stroke: true, strokeWidth: 1.4 },
      { tag: "line", x1: 24, y1: 8, x2: 24, y2: 44, strokeWidth: 1, opacity: 0.65 },
      { tag: "line", x1: 6, y1: 26, x2: 42, y2: 26, strokeWidth: 1, opacity: 0.5 },
      { tag: "polygon", points: "72,52 90,70 72,88 54,70", stroke: true, strokeWidth: 1.4 },
      { tag: "line", x1: 72, y1: 52, x2: 72, y2: 88, strokeWidth: 1, opacity: 0.65 },
      { tag: "polygon", points: "72,14 86,34 58,34", stroke: true, strokeWidth: 1.3, opacity: 0.8 },
      { tag: "line", x1: 72, y1: 14, x2: 72, y2: 34, strokeWidth: 0.9, opacity: 0.5 },
      { tag: "polygon", points: "24,62 38,82 10,82", stroke: true, strokeWidth: 1.3, opacity: 0.8 },
      { tag: "line", x1: 24, y1: 62, x2: 24, y2: 82, strokeWidth: 0.9, opacity: 0.5 },
      { tag: "circle", cx: 48, cy: 48, r: 1.8, fill: true, opacity: 0.7 },
    ],
  },
};
