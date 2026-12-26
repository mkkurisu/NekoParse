import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Ban, EyeOff, ImageOff } from "lucide-react";
import { desktopClient } from "../api/desktopClient";
import { formatMessage, type Translations } from "../i18n";
import type { Locale, SearchHit } from "../types/models";
import { formatDateHeading, formatNumber, formatTime } from "../utils/format";
import {
  detectDeletedMessageKind,
  formatMediaFallbackLabel,
  parseOmittedMediaBody,
} from "../utils/messageFormat";

const PAGE_SIZE = 40;

function renderSnippet(text: string): ReactNode {
  const parts: ReactNode[] = [];
  const regex = /\[([^\]]+)\]/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    parts.push(
      <mark key={`m-${key++}`} className="search-highlight">
        {match[1]}
      </mark>
    );
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts.length > 0 ? parts : text;
}

interface SearchPanelProps {
  chatId: string;
  locale: Locale;
  t: Translations;
  onJumpToSeq: (seq: number) => void;
}

export function SearchPanel({
  chatId,
  locale,
  t,
  onJumpToSeq,
}: SearchPanelProps) {
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [items, setItems] = useState<SearchHit[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setQuery("");
    setSubmitted("");
    setItems([]);
    setTotal(0);
    setHasMore(false);
  }, [chatId]);

  const runSearch = async (text: string, offset: number, append: boolean) => {
    const trimmed = text.trim();
    if (!trimmed) {
      setItems([]);
      setTotal(0);
      setHasMore(false);
      return;
    }
    setLoading(true);
    try {
      const res = await desktopClient.searchMessages(
        chatId,
        trimmed,
        PAGE_SIZE,
        offset
      );
      setItems((prev) => (append ? [...prev, ...res.items] : res.items));
      setTotal(res.total);
      setHasMore(res.has_more);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(query.trim());
    void runSearch(query, 0, false);
  };

  return (
    <>
      <form className="search-form" onSubmit={handleSubmit}>
        <input
          type="search"
          className="text-input"
          placeholder={t.searchPlaceholder}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button type="submit" className="btn btn-accent" disabled={loading}>
          {t.searchButton}
        </button>
      </form>

      {submitted !== "" && (
        <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
          {formatMessage(t.searchResultsCount, {
            count: formatNumber(total, locale),
          })}
        </div>
      )}

      {submitted !== "" && !loading && items.length === 0 && (
        <div style={{ color: "var(--text-muted)", fontSize: 13 }}>
          {t.noResults}
        </div>
      )}

      {items.map((hit) => {
        const rawText = hit.snippet || hit.message.body;
        const deletedKind = !hit.message.media_filename
          ? detectDeletedMessageKind(hit.message.body)
          : null;
        const omitted =
          !hit.message.media_filename && !deletedKind
            ? parseOmittedMediaBody(hit.message.body)
            : null;
        const snippetOmitted = omitted && hit.snippet ? parseOmittedMediaBody(hit.snippet) : null;
        const omittedRemainderNode = omitted
          ? snippetOmitted
            ? snippetOmitted.remainder !== ""
              ? renderSnippet(snippetOmitted.remainder)
              : null
            : hit.snippet && hit.snippet.includes("[")
              ? renderSnippet(hit.snippet)
              : omitted.remainder !== ""
                ? omitted.remainder
                : null
          : null;
        const isViewOnce =
          rawText.trim() === "" && hit.message.is_empty_placeholder;
        return (
          <button
            key={hit.message.id}
            type="button"
            className="panel-card"
            onClick={() => onJumpToSeq(hit.message.seq_id)}
          >
            <div className="panel-card-meta">
              <span>{hit.message.sender_name ?? ""}</span>
              <span>
                {formatDateHeading(hit.message.date_key, locale)}{" "}
                {formatTime(hit.message.timestamp_ms, locale)}
              </span>
            </div>
            <div className="search-snippet">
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
                  {omittedRemainderNode && (
                    <span className="media-omitted-caption">{omittedRemainderNode}</span>
                  )}
                </span>
              ) : rawText.trim() === "" ? (
                formatMediaFallbackLabel(hit.message, t)
              ) : (
                renderSnippet(rawText)
              )}
            </div>
          </button>
        );
      })}

      {hasMore && (
        <button
          type="button"
          className="btn"
          disabled={loading}
          onClick={() => void runSearch(submitted, items.length, true)}
        >
          {loading ? t.loading : t.loadMore}
        </button>
      )}
    </>
  );
}
