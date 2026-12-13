import type { MessageRecord } from "../types/models";

const VIDEO_EXT_RE = /\.(mp4|m4v|mov|webm|mkv|3gp)$/i;

export function isVideoFilename(filename: string | null | undefined): boolean {
  return Boolean(filename && VIDEO_EXT_RE.test(filename.trim()));
}

export interface LightboxLoadMoreResult {
  items: MessageRecord[];
  total: number;
  hasMore: boolean;
}

export interface LightboxPagination {
  total: number;
  hasMore: boolean;
  onLoadMore: () => Promise<LightboxLoadMoreResult | null>;
}

export interface LightboxState {
  items: MessageRecord[];
  index: number;
  total?: number;
  hasMore?: boolean;
  onLoadMore?: () => Promise<LightboxLoadMoreResult | null>;
}

export function buildChatLightboxPool(messages: MessageRecord[]): MessageRecord[] {
  return messages.filter(
    (m) =>
      Boolean(m.media_filename) &&
      (m.media_type === "image" ||
        m.media_type === "gif" ||
        m.media_type === "sticker" ||
        m.media_type === "video")
  );
}

export async function isEmptyMediaUrl(url: string): Promise<boolean> {
  if (!url) {
    return false;
  }
  try {
    const res = await fetch(url, { method: "HEAD" });
    return res.status === 422 || res.headers.get("X-NekoParse-Error") === "empty-file";
  } catch {
    return false;
  }
}
