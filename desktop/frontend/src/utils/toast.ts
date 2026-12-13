import { desktopClient } from "../api/desktopClient";
import { formatMessage, type Translations } from "../i18n";

type ToastListener = (message: string) => void;

const listeners = new Set<ToastListener>();

export function emitToast(message: string): void {
  for (const listener of listeners) {
    listener(message);
  }
}

export function subscribeToast(listener: ToastListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function openMediaExternalWithToast(
  chatId: string,
  filename: string,
  t: Translations
): Promise<void> {
  try {
    await desktopClient.openMediaExternal(chatId, filename);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    emitToast(formatMessage(t.openMediaError, { name: filename, error: detail }));
  }
}
