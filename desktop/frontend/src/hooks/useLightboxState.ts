import { useCallback, useState } from "react";
import type { MessageRecord } from "../types/models";
import {
  buildChatLightboxPool,
  type LightboxPagination,
  type LightboxState,
} from "../utils/mediaHelpers";

export function useLightboxState() {
  const [lightboxState, setLightboxState] = useState<LightboxState | null>(null);

  const openLightbox = useCallback(
    (
      target: MessageRecord,
      pool?: MessageRecord[],
      chatMessages?: MessageRecord[],
      pagination?: LightboxPagination
    ) => {
      const rawPool = pool ?? buildChatLightboxPool(chatMessages ?? []);
      const list = rawPool.filter((m) => Boolean(m.media_filename));
      const found = list.findIndex((m) => m.id === target.id);
      const items = found >= 0 ? list : [target];
      setLightboxState({
        items,
        index: found >= 0 ? found : 0,
        total: pagination?.total,
        hasMore: pagination?.hasMore,
        onLoadMore: pagination?.onLoadMore,
      });
    },
    []
  );

  const handleLoadMore = useCallback(async () => {
    const loader = lightboxState?.onLoadMore;
    if (!loader) {
      return null;
    }
    const res = await loader();
    if (res) {
      setLightboxState((prev) =>
        prev
          ? {
              ...prev,
              items: res.items,
              total: res.total,
              hasMore: res.hasMore,
            }
          : null
      );
    }
    return res;
  }, [lightboxState?.onLoadMore]);

  const setIndex = useCallback((idx: number) => {
    setLightboxState((prev) => (prev ? { ...prev, index: idx } : null));
  }, []);

  const closeLightbox = useCallback(() => setLightboxState(null), []);

  return {
    lightboxState,
    openLightbox,
    handleLoadMore,
    setIndex,
    closeLightbox,
  };
}
