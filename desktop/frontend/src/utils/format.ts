import type { Locale } from "../types/models";

const LOCALE_TAGS: Record<Locale, string> = {
  tr: "tr-TR",
  en: "en-US",
  de: "de-DE",
};

export function formatTime(timestampMs: number, locale: Locale): string {
  return new Intl.DateTimeFormat(LOCALE_TAGS[locale], {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(timestampMs));
}

export function formatDateHeading(dateKey: string, locale: Locale): string {
  const parts = dateKey.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return dateKey;
  }
  const [y, m, d] = parts as [number, number, number];
  return new Intl.DateTimeFormat(LOCALE_TAGS[locale], {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(y, m - 1, d));
}

export function formatNumber(n: number, locale: Locale): string {
  return new Intl.NumberFormat(LOCALE_TAGS[locale]).format(n);
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return "0:00";
  }
  const whole = Math.floor(seconds);
  const m = Math.floor(whole / 60);
  const s = whole % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

const SENDER_PALETTE = [
  "#60a5fa",
  "#34d399",
  "#f472b6",
  "#fbbf24",
  "#a78bfa",
  "#38bdf8",
  "#fb7185",
  "#4ade80",
];

export function senderColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  const idx = Math.abs(hash) % SENDER_PALETTE.length;
  return SENDER_PALETTE[idx] ?? "#60a5fa";
}

const ATTACHED_MARKER_RE =
  /^\s*(?:<attached:\s*[^>]+>|[\u200e\u200f\ufeff]*[^\s\r\n<>:"/\\|?*]+\.[A-Za-z0-9]{1,8}\s*\((?:dosya ekli|dosya eklendi|file attached|Datei angehängt)\))\s*$/gim;

export function sanitizeMessageBody(
  body: string,
  mediaFilename: string | null
): string {
  if (!body) {
    return "";
  }
  let cleaned = body.replace(ATTACHED_MARKER_RE, "");
  if (mediaFilename) {
    const escaped = mediaFilename.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const specificRe = new RegExp(
      `[\\u200e\\u200f\\ufeff]*${escaped}\\s*(?:\\([^)]*\\))?`,
      "gi"
    );
    cleaned = cleaned.replace(specificRe, "");
  }
  return cleaned.replace(/\n{3,}/g, "\n\n").trim();
}
