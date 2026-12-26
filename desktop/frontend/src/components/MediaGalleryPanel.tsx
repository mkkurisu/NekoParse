import { useCallback, useEffect, useRef, useState } from "react";
import { desktopClient } from "../api/desktopClient";
import { formatMessage, type Translations } from "../i18n";
import type { GalleryCategory, Locale, MediaSenderCount, MessageRecord } from "../types/models";
import { formatNumber } from "../utils/format";
import type { LightboxLoadMoreResult, LightboxPagination } from "../utils/mediaHelpers";
import { openMediaExternalWithToast } from "../utils/toast";
import { GalleryListRow, GalleryVisualTile } from "./MediaGalleryItem";
import { ThemedSelect } from "./ThemedSelect";

const CATEGORIES: readonly GalleryCategory[] = ["image", "gif", "video", "audio", "sticker", "document"];

const GALLERY_PAGE_SIZE = 48;

interface MediaGalleryPanelProps {
  chatId: string;
  mediaOrigin: string;
  locale: Locale;
  t: Translations;
  onOpenLightbox: (
    item: MessageRecord,
    items: MessageRecord[],
    pagination?: LightboxPagination
  ) => void;
  onJumpToSeq: (seq: number) => void;
}

export function MediaGalleryPanel({
  chatId,
  mediaOrigin,
  locale,
  t,
  onOpenLightbox,
  onJumpToSeq,
}: MediaGalleryPanelProps) {
  const [category, setCategory] = useState<GalleryCategory>("image");
  const [senderId, setSenderId] = useState<number>(0);
  const [mediaSenders, setMediaSenders] = useState<MediaSenderCount[]>([]);
  const [items, setItems] = useState<MessageRecord[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failedIds, setFailedIds] = useState<Record<number, true>>({});
  const reqIdRef = useRef(0);
  const sendersReqRef = useRef(0);
  const stateRef = useRef({ chatId, category, senderId, items, hasMore, loading });
  stateRef.current = { chatId, category, senderId, items, hasMore, loading };

  const loadPage = useCallback(
    async (cat: GalleryCategory, sid: number, offset: number, append: boolean): Promise<LightboxLoadMoreResult | null> => {
      const reqId = ++reqIdRef.current;
      setLoading(true);
      try {
        const page = await desktopClient.listMediaGallery(chatId, cat, sid, GALLERY_PAGE_SIZE, offset);
        if (reqId !== reqIdRef.current) {
          return null;
        }
        const nextItems = append ? [...stateRef.current.items, ...page.items] : page.items;
        setItems(nextItems);
        setTotal(page.total);
        setHasMore(page.has_more);
        return { items: nextItems, total: page.total, hasMore: page.has_more };
      } finally {
        if (reqId === reqIdRef.current) {
          setLoading(false);
        }
      }
    },
    [chatId]
  );

  useEffect(() => {
    setSenderId(0);
    setMediaSenders([]);
  }, [chatId]);

  useEffect(() => {
    const reqId = ++sendersReqRef.current;
    void desktopClient
      .listMediaSenders(chatId, category)
      .then((list) => {
        if (reqId !== sendersReqRef.current) {
          return;
        }
        setMediaSenders(list);
        setSenderId((prev) => (prev !== 0 && !list.some((s) => s.id === prev) ? 0 : prev));
      })
      .catch(() => {
        if (reqId === sendersReqRef.current) {
          setMediaSenders([]);
        }
      });
  }, [category, chatId]);

  useEffect(() => {
    setItems([]);
    setTotal(null);
    setHasMore(false);
    setFailedIds({});
    void loadPage(category, senderId, 0, false);
  }, [category, loadPage, senderId]);

  const loadMoreForLightbox = useCallback(async () => {
    const st = stateRef.current;
    if (!st.hasMore || st.loading) {
      return null;
    }
    return loadPage(st.category, st.senderId, st.items.length, true);
  }, [loadPage]);

  const openWithPagination = (msg: MessageRecord) => {
    onOpenLightbox(msg, items, {
      total: total ?? items.length,
      hasMore,
      onLoadMore: loadMoreForLightbox,
    });
  };

  const isVisualGrid = category === "image" || category === "gif" || category === "sticker" || category === "video";

  return (
    <>
      <div className="gallery-tabs">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            className={`gallery-tab ${category === cat ? "active" : ""}`}
            onClick={() => setCategory(cat)}
          >
            {t.galleryTabs[cat]}
          </button>
        ))}
      </div>

      {mediaSenders.length > 0 && (
        <div className="gallery-sender-bar">
          {mediaSenders.length <= 4 ? (
            <div className="gallery-sender-pills">
              <button
                type="button"
                className={`gallery-sender-pill ${senderId === 0 ? "active" : ""}`}
                onClick={() => setSenderId(0)}
              >
                {t.allSenders}
              </button>
              {mediaSenders.map((s) => {
                const label = `${s.name} (${formatNumber(s.media_count, locale)})`;
                return (
                  <button
                    key={s.id}
                    type="button"
                    title={label}
                    className={`gallery-sender-pill ${senderId === s.id ? "active" : ""}`}
                    onClick={() => setSenderId(s.id)}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          ) : (
            <ThemedSelect
              className="gallery-sender-select"
              ariaLabel={t.filterBySender}
              value={String(senderId)}
              options={[
                { value: "0", label: t.allSenders },
                ...mediaSenders.map((s) => ({
                  value: String(s.id),
                  label: `${s.name} (${formatNumber(s.media_count, locale)})`,
                })),
              ]}
              onChange={(v) => setSenderId(Number(v))}
            />
          )}
        </div>
      )}

      {total !== null && (
        <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
          {formatMessage(t.galleryTotal, { count: formatNumber(total, locale) })}
        </div>
      )}

      {!loading && items.length === 0 && (
        <div style={{ color: "var(--text-muted)", fontSize: 13 }}>{t.galleryEmpty}</div>
      )}

      {isVisualGrid ? (
        <div className={category === "video" ? "gallery-video-grid" : "gallery-grid"}>
          {items.map((msg) => (
            <GalleryVisualTile
              key={msg.id}
              msg={msg}
              chatId={chatId}
              category={category}
              mediaOrigin={mediaOrigin}
              broken={Boolean(failedIds[msg.id])}
              t={t}
              onImageError={(id) => setFailedIds((prev) => ({ ...prev, [id]: true }))}
              onOpen={openWithPagination}
              onJump={onJumpToSeq}
            />
          ))}
        </div>
      ) : (
        items.map((msg) => (
          <GalleryListRow
            key={msg.id}
            msg={msg}
            category={category}
            locale={locale}
            t={t}
            onPrimaryAction={(item) => {
              if (category === "document") {
                if (item.media_filename) {
                  void openMediaExternalWithToast(chatId, item.media_filename, t);
                }
                return;
              }
              openWithPagination(item);
            }}
            onJump={onJumpToSeq}
          />
        ))
      )}

      {hasMore && (
        <button
          type="button"
          className="btn"
          disabled={loading}
          onClick={() => void loadPage(category, senderId, items.length, true)}
        >
          {loading ? t.loading : t.loadMore}
        </button>
      )}
    </>
  );
}
