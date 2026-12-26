import type { Translations } from "../i18n";
import type { MessageRecord, OmittedMediaKind } from "../types/models";

const ATTACHED_MARKER_RE =
  /^\s*(?:<attached:\s*[^>]+>|[\u200e\u200f\ufeff]*[^\s\r\n<>:"/\\|?*]+\.[A-Za-z0-9]{1,8}\s*\((?:dosya ekli|dosya eklendi|file attached|Datei angehängt)\))\s*$/gim;

export const INVISIBLE_MARKS_RE = /[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;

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

const OMITTED_TAG_ENTRIES: ReadonlyArray<readonly [string, OmittedMediaKind]> = [
  // Turkish
  ["medya dahil edilmedi", "generic"],
  ["görsel dahil edilmedi", "image"],
  ["fotoğraf dahil edilmedi", "image"],
  ["video dahil edilmedi", "video"],
  ["çıkartma dahil edilmedi", "sticker"],
  ["ses dahil edilmedi", "audio"],
  ["gif dahil edilmedi", "gif"],
  ["belge dahil edilmedi", "document"],
  ["kişi kartı dahil edilmedi", "contact"],
  ["album mesajı", "album"],
  ["albüm mesajı", "album"],
  // English
  ["media omitted", "generic"],
  ["image omitted", "image"],
  ["video omitted", "video"],
  ["sticker omitted", "sticker"],
  ["audio omitted", "audio"],
  ["gif omitted", "gif"],
  ["document omitted", "document"],
  ["contact card omitted", "contact"],
  // German
  ["medien ausgeschlossen", "generic"],
  ["bild weggelassen", "image"],
  ["video weggelassen", "video"],
  ["sticker weggelassen", "sticker"],
  ["audio weggelassen", "audio"],
  ["gif weggelassen", "gif"],
  ["dokument weggelassen", "document"],
];

const OMITTED_TAG_MAP = new Map<string, OmittedMediaKind>(OMITTED_TAG_ENTRIES);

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

const DEFAULT_SELF_NAMES = new Set(["siz", "you", "du"]);

function normalizeToken(raw: string): string {
  return raw
    .replace(INVISIBLE_MARKS_RE, "")
    .replace(/\u0307/g, "")
    .trim()
    .toLowerCase();
}

export function parseOmittedMediaBody(
  body: string
): { kind: OmittedMediaKind; remainder: string } | null {
  if (!body) {
    return null;
  }
  const lines = body.split(/\r?\n/);
  const firstRaw = (lines[0] ?? "").replace(INVISIBLE_MARKS_RE, "").trimStart();
  const restLines = lines
    .slice(1)
    .join("\n")
    .replace(INVISIBLE_MARKS_RE, "")
    .trim();

  // Format 1: "<tag>" or "<tag> inline caption"
  if (firstRaw.startsWith("<")) {
    const closeIdx = firstRaw.indexOf(">");
    if (closeIdx > 1) {
      const inner = normalizeToken(firstRaw.slice(1, closeIdx));
      const kind = OMITTED_TAG_MAP.get(inner);
      if (kind) {
        const inlineRest = firstRaw.slice(closeIdx + 1).trim();
        const remainder = [inlineRest, restLines].filter(Boolean).join("\n");
        return { kind, remainder };
      }
    }
  }

  // Format 2: bare tag standalone or followed by whitespace + inline caption
  const firstNorm = normalizeToken(firstRaw);
  for (const [tag, kind] of OMITTED_TAG_ENTRIES) {
    if (firstNorm === tag) {
      return { kind, remainder: restLines };
    }
    if (firstNorm.startsWith(tag)) {
      const nextChar = firstNorm[tag.length];
      if (nextChar === " " || nextChar === "\t") {
        // Slice original string safely by matching tag prefix length on cleaned firstRaw
        const prefixRe = /^[\s\S]*?(?=\s)/;
        const spaceIdx = firstRaw.replace(/\u0307/g, "").toLowerCase().indexOf(tag);
        const afterTag =
          spaceIdx >= 0
            ? firstRaw.slice(spaceIdx + tag.length).trim()
            : firstRaw.replace(prefixRe, "").trim();
        const remainder = [afterTag, restLines].filter(Boolean).join("\n");
        return { kind, remainder };
      }
    }
  }

  return null;
}

export function isOmittedMediaBody(body: string): boolean {
  return parseOmittedMediaBody(body) !== null;
}

export function detectDeletedMessageKind(body: string): "self" | "other" | null {
  if (!body) {
    return null;
  }
  const normalized = normalizeToken(body).replace(/\.+$/, "").trim();
  if (DELETED_SELF_SET.has(normalized)) {
    return "self";
  }
  if (DELETED_OTHER_SET.has(normalized)) {
    return "other";
  }
  return null;
}

export function isDefaultSelfParticipantName(name: string): boolean {
  return DEFAULT_SELF_NAMES.has(normalizeToken(name));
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
