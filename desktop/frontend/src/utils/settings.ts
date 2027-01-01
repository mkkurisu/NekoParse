import type {
  AppSettings,
  DefaultOpenOrder,
  Locale,
  PageSizeOption,
  ThemeId,
} from "../types/models";
import {
  DEFAULT_WALLPAPER_OPACITY,
  DEFAULT_WALLPAPER_PATTERN,
  clampWallpaperOpacity,
  isWallpaperPattern,
} from "./wallpaperPatterns";

const STORAGE_KEY = "nekoparse.settings.v1";

export const VALID_PAGE_SIZES: readonly PageSizeOption[] = [
  50, 100, 150, 200, 300, 500,
];

export const ACCENT_PRESETS: readonly string[] = [
  "#3b82f6",
  "#06b6d4",
  "#10b981",
  "#8b5cf6",
  "#ec4899",
  "#f59e0b",
];

export const DEFAULT_SETTINGS: AppSettings = {
  theme: "frosted-glass",
  accentColor: "#3b82f6",
  lowEndMode: false,
  locale: "en",
  pageSize: 100,
  defaultOpenOrder: "latest",
  lastActiveChatId: null,
  wallpaperPattern: DEFAULT_WALLPAPER_PATTERN,
  wallpaperOpacity: DEFAULT_WALLPAPER_OPACITY,
};

function isThemeId(v: unknown): v is ThemeId {
  return (
    v === "frosted-glass" ||
    v === "amoled" ||
    v === "obsidian" ||
    v === "classic-dark" ||
    v === "clean-light"
  );
}

function isLocale(v: unknown): v is Locale {
  return v === "tr" || v === "en" || v === "de";
}

function isPageSize(v: unknown): v is PageSizeOption {
  return typeof v === "number" && (VALID_PAGE_SIZES as readonly number[]).includes(v);
}

function isOpenOrder(v: unknown): v is DefaultOpenOrder {
  return v === "oldest" || v === "latest";
}

export function normalizeHex(raw: string): string | null {
  const cleaned = raw.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return null;
  }
  return `#${cleaned.toLowerCase()}`;
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_SETTINGS };
    }
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      theme: isThemeId(parsed.theme) ? parsed.theme : DEFAULT_SETTINGS.theme,
      accentColor:
        typeof parsed.accentColor === "string"
          ? normalizeHex(parsed.accentColor) ?? DEFAULT_SETTINGS.accentColor
          : DEFAULT_SETTINGS.accentColor,
      lowEndMode: Boolean(parsed.lowEndMode),
      locale: isLocale(parsed.locale) ? parsed.locale : DEFAULT_SETTINGS.locale,
      pageSize: isPageSize(parsed.pageSize) ? parsed.pageSize : DEFAULT_SETTINGS.pageSize,
      defaultOpenOrder: isOpenOrder(parsed.defaultOpenOrder)
        ? parsed.defaultOpenOrder
        : DEFAULT_SETTINGS.defaultOpenOrder,
      lastActiveChatId:
        typeof parsed.lastActiveChatId === "string" ? parsed.lastActiveChatId : null,
      wallpaperPattern: isWallpaperPattern(parsed.wallpaperPattern)
        ? parsed.wallpaperPattern
        : DEFAULT_WALLPAPER_PATTERN,
      wallpaperOpacity: clampWallpaperOpacity(parsed.wallpaperOpacity),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors cleanly.
  }
}

function mixRgb(
  r: number,
  g: number,
  b: number,
  br: number,
  bg: number,
  bb: number,
  weight: number
): [number, number, number] {
  const w = Math.min(1, Math.max(0, weight));
  return [
    Math.round(r * w + br * (1 - w)),
    Math.round(g * w + bg * (1 - w)),
    Math.round(b * w + bb * (1 - w)),
  ];
}

export function applyThemeToDOM(settings: AppSettings): void {
  const root = document.documentElement;
  root.setAttribute("data-theme", settings.theme);
  root.setAttribute("data-low-end", settings.lowEndMode ? "true" : "false");
  const hex = normalizeHex(settings.accentColor) ?? DEFAULT_SETTINGS.accentColor;
  root.style.setProperty("--accent", hex);
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  root.style.setProperty("--accent-rgb", `${r}, ${g}, ${b}`);
  root.style.setProperty("--accent-soft", `rgba(${r}, ${g}, ${b}, 0.45)`);

  const [dr, dg, db] = mixRgb(r, g, b, 20, 25, 37, 0.26);
  const [ar, ag, ab] = mixRgb(r, g, b, 14, 16, 21, 0.28);
  const [or, og, ob] = mixRgb(r, g, b, 23, 27, 38, 0.25);
  const [lr, lg, lb] = mixRgb(r, g, b, 255, 255, 255, 0.16);
  root.style.setProperty("--accent-bubble-dark", `rgb(${dr}, ${dg}, ${db})`);
  root.style.setProperty("--accent-bubble-translucent", `rgba(${dr}, ${dg}, ${db}, 0.95)`);
  root.style.setProperty("--accent-bubble-amoled", `rgb(${ar}, ${ag}, ${ab})`);
  root.style.setProperty("--accent-bubble-obsidian", `rgb(${or}, ${og}, ${ob})`);
  root.style.setProperty("--accent-bubble-light", `rgb(${lr}, ${lg}, ${lb})`);
}
