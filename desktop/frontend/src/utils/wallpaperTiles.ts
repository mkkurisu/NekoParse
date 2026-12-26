import type { WallpaperPattern } from "../types/models";

export type RenderableWallpaperPattern = Exclude<WallpaperPattern, "none">;

export type SvgPrimitive =
  | {
      tag: "path";
      d: string;
      stroke?: boolean;
      fill?: boolean;
      color?: string;
      strokeWidth?: number;
      opacity?: number;
      transform?: string;
    }
  | {
      tag: "circle";
      cx: number;
      cy: number;
      r: number;
      stroke?: boolean;
      fill?: boolean;
      color?: string;
      strokeWidth?: number;
      opacity?: number;
      transform?: string;
    }
  | {
      tag: "line";
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      color?: string;
      strokeWidth?: number;
      opacity?: number;
      transform?: string;
    }
  | {
      tag: "polygon";
      points: string;
      stroke?: boolean;
      fill?: boolean;
      color?: string;
      strokeWidth?: number;
      opacity?: number;
      transform?: string;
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
      color?: string;
      strokeWidth?: number;
      opacity?: number;
      transform?: string;
    };

export interface WallpaperTile {
  width: number;
  height: number;
  nodes: readonly SvgPrimitive[];
}

const NEKO_1 = "var(--wp-neko-1)";
const NEKO_2 = "var(--wp-neko-2)";
const NEKO_3 = "var(--wp-neko-3)";
const SAK_1 = "var(--wp-sakura-1)";
const SAK_2 = "var(--wp-sakura-2)";
const SAK_3 = "var(--wp-sakura-3)";
const CYB_1 = "var(--wp-cyber-1)";
const CYB_2 = "var(--wp-cyber-2)";
const MNG_1 = "var(--wp-manga-1)";
const MNG_2 = "var(--wp-manga-2)";
const ORG_1 = "var(--wp-origami-1)";
const ORG_2 = "var(--wp-origami-2)";

// Half-staggered (brick-offset) multi-color geometric tiles.
// Each tile has <= 35 primitives and wraps seamlessly along tile edges.
export const WALLPAPER_TILES: Record<RenderableWallpaperPattern, WallpaperTile> = {
  "neko-doodle": {
    width: 160,
    height: 140,
    nodes: [
      // Cat paw (upper-left, tilted)
      { tag: "circle", cx: 30, cy: 36, r: 6.5, fill: true, color: NEKO_1, opacity: 0.9 },
      { tag: "circle", cx: 21, cy: 27, r: 2.8, fill: true, color: NEKO_1, opacity: 0.9 },
      { tag: "circle", cx: 28, cy: 22, r: 2.8, fill: true, color: NEKO_1, opacity: 0.9 },
      { tag: "circle", cx: 36, cy: 23, r: 2.8, fill: true, color: NEKO_1, opacity: 0.9 },
      { tag: "circle", cx: 41, cy: 30, r: 2.5, fill: true, color: NEKO_1, opacity: 0.9 },
      // .zip archive box (staggered right-top)
      { tag: "rect", x: 100, y: 20, width: 28, height: 22, rx: 4, stroke: true, color: NEKO_2, strokeWidth: 1.7, transform: "rotate(9 114 31)" },
      { tag: "line", x1: 114, y1: 20, x2: 114, y2: 34, color: NEKO_2, strokeWidth: 1.5, transform: "rotate(9 114 31)" },
      { tag: "rect", x: 111, y: 31, width: 6, height: 6, rx: 1, fill: true, color: NEKO_3, transform: "rotate(9 114 31)" },
      // Chat bubble (staggered bottom-left)
      { tag: "path", d: "M16 96 Q16 86 28 86 L50 86 Q62 86 62 96 Q62 106 50 106 L34 106 L22 114 L25 106 Q16 105 16 96 Z", stroke: true, color: NEKO_3, strokeWidth: 1.6, transform: "rotate(-7 39 100)" },
      { tag: "circle", cx: 31, cy: 96, r: 1.7, fill: true, color: NEKO_1, transform: "rotate(-7 39 100)" },
      { tag: "circle", cx: 39, cy: 96, r: 1.7, fill: true, color: NEKO_1, transform: "rotate(-7 39 100)" },
      { tag: "circle", cx: 47, cy: 96, r: 1.7, fill: true, color: NEKO_1, transform: "rotate(-7 39 100)" },
      // Zipper pull motif (staggered bottom-right)
      { tag: "line", x1: 112, y1: 78, x2: 112, y2: 108, color: NEKO_2, strokeWidth: 1.4, transform: "rotate(14 112 96)" },
      { tag: "path", d: "M108 82 H116 M108 88 H116 M108 94 H116 M108 100 H116", stroke: true, color: NEKO_2, strokeWidth: 1.3, transform: "rotate(14 112 96)" },
      { tag: "rect", x: 107, y: 106, width: 10, height: 14, rx: 3, stroke: true, color: NEKO_1, strokeWidth: 1.6, transform: "rotate(14 112 96)" },
      // Edge-wrapped sparkle accents (seamless seam bridge)
      { tag: "path", d: "M76 58 L78 63 L83 65 L78 67 L76 72 L74 67 L69 65 L74 63 Z", stroke: true, color: NEKO_3, strokeWidth: 1.2 },
      { tag: "path", d: "M0 64 L2 68 L6 70 L2 72 L0 76 L-2 72 L-6 70 L-2 68 Z", fill: true, color: NEKO_1, opacity: 0.7 },
      { tag: "path", d: "M160 64 L162 68 L166 70 L162 72 L160 76 L158 72 L154 70 L158 68 Z", fill: true, color: NEKO_1, opacity: 0.7 },
      { tag: "circle", cx: 80, cy: 0, r: 2.2, fill: true, color: NEKO_2, opacity: 0.75 },
      { tag: "circle", cx: 80, cy: 140, r: 2.2, fill: true, color: NEKO_2, opacity: 0.75 },
    ],
  },
  "sakura-paws": {
    width: 152,
    height: 136,
    nodes: [
      // Sakura blossom (upper-left)
      { tag: "path", d: "M34 18 C27 17 24 25 29 30 C23 34 25 42 33 41 C36 47 44 46 44 39 C51 41 54 33 47 29 C53 23 49 16 42 21 C40 15 36 15 34 18 Z", stroke: true, color: SAK_1, strokeWidth: 1.5, transform: "rotate(-10 38 30)" },
      { tag: "circle", cx: 38, cy: 30, r: 3.1, fill: true, color: SAK_2 },
      // Loose drifting petals (staggered)
      { tag: "path", d: "M108 18 C115 12 122 20 116 27 C110 31 104 24 108 18 Z", fill: true, color: SAK_2, opacity: 0.85, transform: "rotate(18 112 22)" },
      { tag: "path", d: "M24 88 C31 82 38 90 32 97 C26 101 20 94 24 88 Z", stroke: true, color: SAK_1, strokeWidth: 1.4, transform: "rotate(-22 28 92)" },
      { tag: "path", d: "M82 60 C87 56 93 62 88 67 C84 70 79 65 82 60 Z", fill: true, color: SAK_3, opacity: 0.8 },
      // Rose paw print (staggered lower-right)
      { tag: "circle", cx: 112, cy: 98, r: 7, fill: true, color: SAK_3, opacity: 0.88 },
      { tag: "circle", cx: 102, cy: 89, r: 3, fill: true, color: SAK_1, opacity: 0.9 },
      { tag: "circle", cx: 109, cy: 84, r: 3, fill: true, color: SAK_1, opacity: 0.9 },
      { tag: "circle", cx: 117, cy: 85, r: 3, fill: true, color: SAK_1, opacity: 0.9 },
      { tag: "circle", cx: 123, cy: 91, r: 2.7, fill: true, color: SAK_1, opacity: 0.9 },
      // Small secondary blossom (bottom-left center)
      { tag: "path", d: "M58 106 C53 105 51 111 55 114 C51 117 52 123 58 122 C60 126 66 125 66 120 C71 122 73 116 68 113 C72 109 69 104 64 108 C62 103 60 103 58 106 Z", fill: true, color: SAK_1, opacity: 0.65 },
      { tag: "circle", cx: 61, cy: 114, r: 2, fill: true, color: SAK_2 },
      // Seamless wrapped dots/petals
      { tag: "circle", cx: 0, cy: 58, r: 2.3, fill: true, color: SAK_2, opacity: 0.8 },
      { tag: "circle", cx: 152, cy: 58, r: 2.3, fill: true, color: SAK_2, opacity: 0.8 },
      { tag: "circle", cx: 76, cy: 0, r: 2, fill: true, color: SAK_3, opacity: 0.75 },
      { tag: "circle", cx: 76, cy: 136, r: 2, fill: true, color: SAK_3, opacity: 0.75 },
    ],
  },
  "cyber-grid": {
    width: 140,
    height: 120,
    nodes: [
      // Staggered hexagons
      { tag: "polygon", points: "35,10 56,22 56,46 35,58 14,46 14,22", stroke: true, color: CYB_1, strokeWidth: 1.2, opacity: 0.7 },
      { tag: "polygon", points: "105,62 126,74 126,98 105,110 84,98 84,74", stroke: true, color: CYB_2, strokeWidth: 1.2, opacity: 0.7 },
      // Data traces & nodes
      { tag: "path", d: "M56 34 H84 L94 24 H116", stroke: true, color: CYB_1, strokeWidth: 1.1, opacity: 0.65 },
      { tag: "path", d: "M84 86 H58 L48 96 H26", stroke: true, color: CYB_2, strokeWidth: 1.1, opacity: 0.65 },
      { tag: "circle", cx: 35, cy: 34, r: 2.4, fill: true, color: CYB_1 },
      { tag: "circle", cx: 116, cy: 24, r: 2.6, fill: true, color: CYB_2 },
      { tag: "circle", cx: 26, cy: 96, r: 2.6, fill: true, color: CYB_1 },
      { tag: "circle", cx: 70, cy: 60, r: 2, fill: true, color: CYB_2 },
      // Minimal geometric cat silhouette (inside staggered lower-right hex)
      { tag: "path", d: "M96 92 L96 78 L101 84 L109 84 L114 78 L114 92 Q114 98 105 98 Q96 98 96 92 Z", stroke: true, color: CYB_1, strokeWidth: 1.4 },
      { tag: "circle", cx: 102, cy: 89, r: 1.2, fill: true, color: CYB_2 },
      { tag: "circle", cx: 108, cy: 89, r: 1.2, fill: true, color: CYB_2 },
      // Seamless wrapped connector brackets
      { tag: "path", d: "M0 34 H14", stroke: true, color: CYB_2, strokeWidth: 1, opacity: 0.55 },
      { tag: "path", d: "M126 34 H140", stroke: true, color: CYB_2, strokeWidth: 1, opacity: 0.55 },
      { tag: "path", d: "M70 0 V12", stroke: true, color: CYB_1, strokeWidth: 1, opacity: 0.5 },
      { tag: "path", d: "M70 108 V120", stroke: true, color: CYB_1, strokeWidth: 1, opacity: 0.5 },
    ],
  },
  "manga-halftone": {
    width: 120,
    height: 108,
    nodes: [
      // Tilted speech-frame accents (staggered brick offset)
      { tag: "path", d: "M14 20 H54 V46 H34 L24 54 L26 46 H14 Z", stroke: true, color: MNG_1, strokeWidth: 1.4, opacity: 0.78, transform: "rotate(-6 34 34)" },
      { tag: "path", d: "M68 62 H106 V86 H88 L79 94 L80 86 H68 Z", stroke: true, color: MNG_2, strokeWidth: 1.4, opacity: 0.78, transform: "rotate(7 87 76)" },
      // Staggered halftone dot clusters
      { tag: "circle", cx: 78, cy: 18, r: 3.1, fill: true, color: MNG_2, opacity: 0.9 },
      { tag: "circle", cx: 90, cy: 14, r: 2.3, fill: true, color: MNG_1, opacity: 0.85 },
      { tag: "circle", cx: 101, cy: 20, r: 1.7, fill: true, color: MNG_2, opacity: 0.75 },
      { tag: "circle", cx: 84, cy: 29, r: 2.4, fill: true, color: MNG_1, opacity: 0.85 },
      { tag: "circle", cx: 96, cy: 31, r: 1.5, fill: true, color: MNG_2, opacity: 0.7 },
      { tag: "circle", cx: 22, cy: 76, r: 3.1, fill: true, color: MNG_1, opacity: 0.9 },
      { tag: "circle", cx: 34, cy: 72, r: 2.3, fill: true, color: MNG_2, opacity: 0.85 },
      { tag: "circle", cx: 45, cy: 78, r: 1.7, fill: true, color: MNG_1, opacity: 0.75 },
      { tag: "circle", cx: 28, cy: 87, r: 2.4, fill: true, color: MNG_2, opacity: 0.85 },
      { tag: "circle", cx: 40, cy: 89, r: 1.5, fill: true, color: MNG_1, opacity: 0.7 },
      // Edge-wrapped dots
      { tag: "circle", cx: 0, cy: 54, r: 2.2, fill: true, color: MNG_1, opacity: 0.75 },
      { tag: "circle", cx: 120, cy: 54, r: 2.2, fill: true, color: MNG_1, opacity: 0.75 },
      { tag: "circle", cx: 60, cy: 0, r: 2.0, fill: true, color: MNG_2, opacity: 0.75 },
      { tag: "circle", cx: 60, cy: 108, r: 2.0, fill: true, color: MNG_2, opacity: 0.75 },
    ],
  },
  "minimal-origami": {
    width: 152,
    height: 132,
    nodes: [
      // Origami cat head (upper-left, slight tilt)
      { tag: "polygon", points: "22,42 22,18 34,29 44,29 56,18 56,42 39,54", stroke: true, color: ORG_1, strokeWidth: 1.4, transform: "rotate(-8 39 36)" },
      { tag: "line", x1: 39, y1: 29, x2: 39, y2: 54, color: ORG_2, strokeWidth: 1, opacity: 0.75, transform: "rotate(-8 39 36)" },
      { tag: "line", x1: 22, y1: 42, x2: 56, y2: 42, color: ORG_1, strokeWidth: 0.9, opacity: 0.6, transform: "rotate(-8 39 36)" },
      // Paper plane (staggered right-top)
      { tag: "polygon", points: "92,34 130,20 112,50 105,39", stroke: true, color: ORG_2, strokeWidth: 1.4, transform: "rotate(10 112 34)" },
      { tag: "line", x1: 105, y1: 39, x2: 130, y2: 20, color: ORG_1, strokeWidth: 1, opacity: 0.75, transform: "rotate(10 112 34)" },
      // Small folded diamond (bottom-left staggered)
      { tag: "polygon", points: "44,82 62,100 44,118 26,100", stroke: true, color: ORG_2, strokeWidth: 1.3, opacity: 0.85 },
      { tag: "line", x1: 44, y1: 82, x2: 44, y2: 118, color: ORG_1, strokeWidth: 0.9, opacity: 0.65 },
      // Origami cat head (staggered lower-right)
      { tag: "polygon", points: "96,96 96,76 106,85 114,85 124,76 124,96 110,106", stroke: true, color: ORG_1, strokeWidth: 1.3, opacity: 0.9, transform: "rotate(12 110 92)" },
      { tag: "line", x1: 110, y1: 85, x2: 110, y2: 106, color: ORG_2, strokeWidth: 0.9, opacity: 0.7, transform: "rotate(12 110 92)" },
      // Edge-wrapped fold accents
      { tag: "circle", cx: 76, cy: 64, r: 2, fill: true, color: ORG_1, opacity: 0.7 },
      { tag: "circle", cx: 0, cy: 66, r: 1.8, fill: true, color: ORG_2, opacity: 0.65 },
      { tag: "circle", cx: 152, cy: 66, r: 1.8, fill: true, color: ORG_2, opacity: 0.65 },
      { tag: "circle", cx: 76, cy: 0, r: 1.8, fill: true, color: ORG_1, opacity: 0.65 },
      { tag: "circle", cx: 76, cy: 132, r: 1.8, fill: true, color: ORG_1, opacity: 0.65 },
    ],
  },
};
