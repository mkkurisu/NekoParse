import type { Translations } from "../i18n";
import { desktopClient } from "../api/desktopClient";

export type MediaErrorKind =
  | "codec"
  | "missing"
  | "empty"
  | "transcode_failed"
  | "linux_gstreamer"
  | null;

let ffmpegCheckPromise: Promise<boolean> | null = null;

export function checkSystemFFmpeg(): Promise<boolean> {
  if (!ffmpegCheckPromise) {
    ffmpegCheckPromise = desktopClient.hasSystemFFmpeg().catch(() => false);
  }
  return ffmpegCheckPromise;
}

export type TranscodeProbeResult = "ok" | "empty" | "failed";

export async function probeTranscodeUrl(url: string): Promise<TranscodeProbeResult> {
  if (!url) {
    return "failed";
  }
  try {
    const res = await fetch(url, { method: "HEAD" });
    if (res.status === 422 || res.headers.get("X-NekoParse-Error") === "empty-file") {
      return "empty";
    }
    return res.status === 200 ? "ok" : "failed";
  } catch {
    return "failed";
  }
}

export function mediaErrorDetail(kind: Exclude<MediaErrorKind, null>, t: Translations): string {
  switch (kind) {
    case "empty":
      return t.mediaEmptyFileDetail;
    case "transcode_failed":
      return t.videoTranscodeFailed;
    case "linux_gstreamer":
      return t.videoLinuxGStreamerMissing;
    case "codec":
      return t.videoCodecFallback;
    default:
      return t.mediaFileMissingDetail;
  }
}
