import { useEffect, useState } from "react";
import { Ban, EyeOff, ImageOff, Star } from "lucide-react";
import { desktopClient } from "../api/desktopClient";
import type { Translations } from "../i18n";
import type { Locale, MessageRecord } from "../types/models";
import { formatDateHeading, formatTime } from "../utils/format";
import {
  detectDeletedMessageKind,
  formatMediaFallbackLabel,
  parseOmittedMediaBody,
  sanitizeMessageBody,
} from "../utils/messageFormat";

interface StarredPanelProps {
  chatId: string;
  starVersion: number;
  locale: Locale;
  t: Translations;
  onJumpToSeq: (seq: number) => void;
  onUnstar: (messageId: number) => void;
}

export function StarredPanel({
  chatId,
  starVersion,
  locale,
  t,
  onJumpToSeq,
  onUnstar,
}: StarredPanelProps) {
  const [items, setItems] = useState<MessageRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setItems([]);
    setLoading(true);
  }, [chatId]);

  useEffect(() => {
    let cancelled = false;
    void desktopClient
      .listStarredMessages(chatId)
      .then((res) => {
        if (!cancelled) {
          setItems(res);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [chatId, starVersion]);

  if (loading) {
    return <div style={{ color: "var(--text-muted)" }}>{t.loading}</div>;
  }

  if (items.length === 0) {
    return <div style={{ color: "var(--text-muted)" }}>{t.noStarred}</div>;
  }

  return (
    <>
      {items.map((msg) => {
        const cleanBody = sanitizeMessageBody(msg.body, msg.media_filename);
        const deletedKind = !msg.media_filename ? detectDeletedMessageKind(cleanBody) : null;
        const omitted = !msg.media_filename && !deletedKind ? parseOmittedMediaBody(cleanBody) : null;
        const isViewOnce = cleanBody === "" && msg.is_empty_placeholder;
        const fallback =
          cleanBody === "" && !isViewOnce ? formatMediaFallbackLabel(msg, t) : "";
        return (
          <div key={msg.id} className="panel-card">
            <div className="panel-card-meta">
              <span>{msg.sender_name ?? ""}</span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <span>
                  {formatDateHeading(msg.date_key, locale)}{" "}
                  {formatTime(msg.timestamp_ms, locale)}
                </span>
                <button
                  type="button"
                  className="star-btn starred"
                  title={t.unstarMessage}
                  aria-label={t.unstarMessage}
                  onClick={() => {
                    onUnstar(msg.id);
                    setItems((prev) => prev.filter((x) => x.id !== msg.id));
                  }}
                >
                  <Star size={13} fill="currentColor" />
                </button>
              </span>
            </div>
            <button
              type="button"
              className="starred-body"
              onClick={() => onJumpToSeq(msg.seq_id)}
            >
              {isViewOnce ? (
                <span className="view-once-badge">
                  <EyeOff size={13} />
                  <span>{t.viewOnceMedia}</span>
                </span>
              ) : deletedKind ? (
                <span className="deleted-msg-badge">
                  <Ban size={13} />
                  <span>
                    {deletedKind === "self" ? t.deletedMessageSelf : t.deletedMessageOther}
                  </span>
                </span>
              ) : omitted ? (
                <span className="media-omitted-wrap">
                  <span className="media-omitted-badge">
                    <ImageOff size={13} />
                    <span>{t.omittedMediaLabels[omitted.kind]}</span>
                  </span>
                  {omitted.remainder !== "" && (
                    <span className="media-omitted-caption">{omitted.remainder}</span>
                  )}
                </span>
              ) : (
                cleanBody || fallback
              )}
            </button>
          </div>
        );
      })}
    </>
  );
}
