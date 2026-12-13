import type { Translations } from "../i18n";
import type { Locale, MessageRecord } from "../types/models";

const LOCALE_TAGS: Record<Locale, string> = {
  tr: "tr-TR",
  en: "en-US",
  de: "de-DE",
};

export function formatTime(timestampMs: number, locale: Locale): string {
  return new Intl.DateTimeFormat(LOCALE_TAGS[locale], {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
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
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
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

const INVISIBLE_MARKS_RE = /[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;
const OMITTED_MEDIA_SET = new Set([
  "medya dahil edilmedi",
  "media omitted",
  "medien ausgeschlossen",
  "image omitted",
  "video omitted",
  "audio omitted",
  "sticker omitted",
  "document omitted",
  "gif omitted",
]);

const DELETED_SELF_SET = new Set([
  "bu mesajı sildiniz",
  "bu mesaji sildiniz",
  "you deleted this message",
  "du hast diese nachricht gelöscht",
]);

const DELETED_OTHER_SET = new Set([
  "bu mesaj silindi",
  "this message was deleted",
  "diese nachricht wurde gelöscht",
]);

export function parseOmittedMediaBody(body: string): { remainder: string } | null {
  if (!body) {
    return null;
  }
  const lines = body.split(/\r?\n/);
  const firstNormalized = (lines[0] ?? "")
    .replace(INVISIBLE_MARKS_RE, "")
    .trim()
    .replace(/^<+|>+$/g, "")
    .replace(/\u0307/g, "")
    .trim()
    .toLowerCase();
  if (!OMITTED_MEDIA_SET.has(firstNormalized)) {
    return null;
  }
  const remainder = lines
    .slice(1)
    .join("\n")
    .replace(INVISIBLE_MARKS_RE, "")
    .trim();
  return { remainder };
}

export function isOmittedMediaBody(body: string): boolean {
  return parseOmittedMediaBody(body) !== null;
}

export function detectDeletedMessageKind(body: string): "self" | "other" | null {
  if (!body) {
    return null;
  }
  const normalized = body
    .replace(INVISIBLE_MARKS_RE, "")
    .trim()
    .replace(/\.+$/, "")
    .replace(/\u0307/g, "")
    .trim()
    .toLowerCase();
  if (DELETED_SELF_SET.has(normalized)) {
    return "self";
  }
  if (DELETED_OTHER_SET.has(normalized)) {
    return "other";
  }
  return null;
}

export function formatMediaFallbackLabel(
  msg: Pick<MessageRecord, "media_type" | "media_filename">,
  t: Translations
): string {
  const label = msg.media_type ? t.mediaLabels[msg.media_type] : "";
  if (label && msg.media_filename) {
    return `[${label}] ${msg.media_filename}`;
  }
  if (label) {
    return `[${label}]`;
  }
  return msg.media_filename ?? "";
}
