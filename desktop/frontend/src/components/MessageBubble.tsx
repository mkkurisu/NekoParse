import { Ban, EyeOff, ImageOff, Star } from "lucide-react";
import type { Translations } from "../i18n";
import type { Locale, MessageRecord } from "../types/models";
import { formatTime, senderColor } from "../utils/format";
import {
  detectDeletedMessageKind,
  parseOmittedMediaBody,
  sanitizeMessageBody,
} from "../utils/messageFormat";
import { parsePoll } from "../utils/poll";
import { MediaContent } from "./MediaContent";
import { PollCard } from "./PollCard";

interface MessageBubbleProps {
  message: MessageRecord;
  isSelf: boolean;
  highlighted: boolean;
  mediaOrigin: string;
  locale: Locale;
  t: Translations;
  onToggleStar: (messageId: number) => void;
  onOpenLightbox: (message: MessageRecord) => void;
}

export function MessageBubble({
  message,
  isSelf,
  highlighted,
  mediaOrigin,
  locale,
  t,
  onToggleStar,
  onOpenLightbox,
}: MessageBubbleProps) {
  if (message.is_system) {
    return (
      <div
        className={`system-pill ${highlighted ? "highlighted" : ""}`}
        data-seq-id={message.seq_id}
        data-message-id={message.seq_id}
      >
        {message.body}
      </div>
    );
  }

  const cleanBody = sanitizeMessageBody(message.body, message.media_filename);
  const deletedKind = !message.media_filename ? detectDeletedMessageKind(cleanBody) : null;
  const omitted = !message.media_filename && !deletedKind ? parseOmittedMediaBody(cleanBody) : null;
  const poll = !message.media_filename && !deletedKind && !omitted ? parsePoll(cleanBody) : null;

  return (
    <div
      data-seq-id={message.seq_id}
      data-message-id={message.seq_id}
      className={`msg-row ${isSelf ? "self" : "other"} ${
        highlighted ? "highlighted" : ""
      }`}
    >
      <div className="msg-bubble">
        {!isSelf && message.sender_name && (
          <div
            className="msg-sender"
            style={{ color: senderColor(message.sender_name) }}
          >
            {message.sender_name}
          </div>
        )}

        {message.is_empty_placeholder && !message.media_filename && (
          <div className="view-once-badge">
            <EyeOff size={14} />
            <span>{t.viewOnceMedia}</span>
          </div>
        )}

        <MediaContent
          message={message}
          mediaOrigin={mediaOrigin}
          t={t}
          onOpenLightbox={onOpenLightbox}
        />

        {deletedKind ? (
          <div className="deleted-msg-badge">
            <Ban size={14} />
            <span>{deletedKind === "self" ? t.deletedMessageSelf : t.deletedMessageOther}</span>
          </div>
        ) : omitted ? (
          <div className="media-omitted-wrap">
            <div className="media-omitted-badge">
              <ImageOff size={14} />
              <span>{t.omittedMediaLabels[omitted.kind]}</span>
            </div>
            {omitted.remainder !== "" && (
              <div className="msg-body media-omitted-caption">{omitted.remainder}</div>
            )}
          </div>
        ) : poll ? (
          <PollCard poll={poll} locale={locale} t={t} />
        ) : (
          cleanBody !== "" && <div className="msg-body">{cleanBody}</div>
        )}

        <div className="msg-meta">
          {message.is_edited && <span className="msg-tag">{t.editedTag}</span>}
          {message.is_deleted && !deletedKind && <span className="msg-tag">{t.deletedTag}</span>}
          <span>{formatTime(message.timestamp_ms, locale)}</span>
          <button
            type="button"
            className={`star-btn ${message.is_starred ? "starred" : ""}`}
            title={message.is_starred ? t.unstarMessage : t.starMessage}
            aria-label={message.is_starred ? t.unstarMessage : t.starMessage}
            onClick={() => onToggleStar(message.id)}
          >
            <Star
              size={13}
              fill={message.is_starred ? "currentColor" : "none"}
            />
          </button>
        </div>
      </div>
    </div>
  );
}
