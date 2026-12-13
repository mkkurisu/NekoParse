import { X } from "lucide-react";
import type { ReactNode } from "react";
import type { Translations } from "../i18n";
import type { DrawerTab } from "../types/models";

interface RightDrawerProps {
  activeTab: DrawerTab;
  t: Translations;
  onClose: () => void;
  children: ReactNode;
}

export function RightDrawer({
  activeTab,
  t,
  onClose,
  children,
}: RightDrawerProps) {
  if (!activeTab) {
    return null;
  }

  const titles: Record<Exclude<DrawerTab, null>, string> = {
    search: t.search,
    dates: t.dateJump,
    starred: t.starred,
    gallery: t.mediaGallery,
  };

  return (
    <aside className="right-drawer">
      <div className="drawer-header">
        <span>{titles[activeTab]}</span>
        <button
          type="button"
          className="icon-btn"
          title={t.closePanel}
          aria-label={t.closePanel}
          onClick={onClose}
        >
          <X size={17} />
        </button>
      </div>
      <div className="drawer-body">{children}</div>
    </aside>
  );
}
