import { buildMediaUrl, desktopClient } from "../api/desktopClient";

interface ThumbRequest {
  key: string;
  chatId: string;
  filename: string;
  mediaOrigin: string;
}

interface PendingJob extends ThumbRequest {
  listeners: Set<(result: string | null) => void>;
}

const MAX_CACHE_SIZE = 400;
const CAPTURE_TIMEOUT_MS = 3500;
const MAX_THUMB_WIDTH = 320;

const resolvedCache = new Map<string, string>();
const failedCache = new Set<string>();
const pendingMap = new Map<string, PendingJob>();
const queue: PendingJob[] = [];
let running = false;

function rememberThumb(key: string, dataUrl: string) {
  if (resolvedCache.size >= MAX_CACHE_SIZE) {
    const oldest = resolvedCache.keys().next().value;
    if (oldest !== undefined) {
      resolvedCache.delete(oldest);
    }
  }
  resolvedCache.set(key, dataUrl);
}

export function getCachedVideoThumb(key: string): string | "failed" | null {
  const hit = resolvedCache.get(key);
  if (hit) {
    return hit;
  }
  if (failedCache.has(key)) {
    return "failed";
  }
  return null;
}

export function enqueueVideoThumb(
  req: ThumbRequest,
  onDone: (result: string | null) => void
): () => void {
  const cached = getCachedVideoThumb(req.key);
  if (cached === "failed") {
    onDone(null);
    return () => {};
  }
  if (cached) {
    onDone(cached);
    return () => {};
  }

  let job = pendingMap.get(req.key);
  if (!job) {
    job = { ...req, listeners: new Set() };
    pendingMap.set(req.key, job);
    queue.push(job);
  }
  job.listeners.add(onDone);
  if (!running) {
    void drainQueue();
  }

  return () => {
    const active = pendingMap.get(req.key);
    if (!active) {
      return;
    }
    active.listeners.delete(onDone);
    if (active.listeners.size === 0) {
      const idx = queue.indexOf(active);
      if (idx >= 0) {
        queue.splice(idx, 1);
        pendingMap.delete(req.key);
      }
    }
  };
}

async function drainQueue() {
  if (running) {
    return;
  }
  running = true;
  try {
    while (queue.length > 0) {
      const job = queue.shift()!;
      if (job.listeners.size === 0) {
        pendingMap.delete(job.key);
        continue;
      }
      const dataUrl = await captureVideoPoster(job);
      pendingMap.delete(job.key);
      if (dataUrl) {
        rememberThumb(job.key, dataUrl);
        void desktopClient
          .saveVideoThumb(job.chatId, job.filename, dataUrl)
          .catch(() => {});
      } else {
        failedCache.add(job.key);
      }
      for (const cb of job.listeners) {
        cb(dataUrl);
      }
    }
  } finally {
    running = false;
  }
}

function captureVideoPoster(req: ThumbRequest): Promise<string | null> {
  if (!req.mediaOrigin) {
    return Promise.resolve(null);
  }
  const src = buildMediaUrl(req.chatId, req.filename, req.mediaOrigin);
  return new Promise((resolve) => {
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.crossOrigin = "anonymous";

    let settled = false;
    const finish = (result: string | null) => {
      if (settled) {
        return;
      }
      settled = true;
      window.clearTimeout(timer);
      video.onloadeddata = null;
      video.onseeked = null;
      video.onerror = null;
      video.pause();
      video.removeAttribute("src");
      video.load();
      resolve(result);
    };

    const drawFrame = () => {
      try {
        const vw = video.videoWidth;
        const vh = video.videoHeight;
        if (!vw || !vh) {
          finish(null);
          return;
        }
        const scale = Math.min(1, MAX_THUMB_WIDTH / vw);
        const w = Math.max(1, Math.round(vw * scale));
        const h = Math.max(1, Math.round(vh * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          finish(null);
          return;
        }
        ctx.drawImage(video, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.78);
        finish(dataUrl.startsWith("data:image/jpeg") ? dataUrl : null);
      } catch {
        finish(null);
      }
    };

    const timer = window.setTimeout(() => finish(null), CAPTURE_TIMEOUT_MS);

    video.onerror = () => finish(null);
    video.onseeked = () => drawFrame();
    video.onloadeddata = () => {
      const dur = video.duration;
      if (Number.isFinite(dur) && dur > 0.5 && video.currentTime < 0.05) {
        video.currentTime = Math.min(0.25, dur * 0.15);
      } else {
        drawFrame();
      }
    };

    video.src = src;
  });
}
