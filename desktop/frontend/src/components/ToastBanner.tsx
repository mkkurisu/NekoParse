import { useEffect, useState } from "react";
import { AlertCircle, X } from "lucide-react";
import type { Translations } from "../i18n";
import { subscribeToast } from "../utils/toast";

interface ToastBannerProps {
  t: Translations;
}

export function ToastBanner({ t }: ToastBannerProps) {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let timer: number | undefined;
    const unsub = subscribeToast((msg) => {
      setMessage(msg);
      if (timer !== undefined) {
        window.clearTimeout(timer);
      }
      timer = window.setTimeout(() => setMessage(null), 5000);
    });
    return () => {
      unsub();
      if (timer !== undefined) {
        window.clearTimeout(timer);
      }
    };
  }, []);

  if (!message) {
    return null;
  }

  return (
    <div className="toast-banner" role="alert">
      <AlertCircle size={16} style={{ color: "#f87171", flexShrink: 0 }} />
      <span className="toast-banner-text">{message}</span>
      <button
        type="button"
        className="icon-btn"
        title={t.closePanel}
        aria-label={t.closePanel}
        onClick={() => setMessage(null)}
      >
        <X size={14} />
      </button>
    </div>
  );
}
