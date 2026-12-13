import {
  Calendar,
  Images,
  PanelLeftOpen,
  Search,
  Star,
} from "lucide-react";
import type { Translations } from "../i18n";
import type { ChatRecord, DrawerTab, Participant } from "../types/models";

interface ChatHeaderProps {
  sidebarOpen: boolean;
  chat: ChatRecord | null;
  participants: Participant[];
  activeDrawer: DrawerTab;
  t: Translations;
  onToggleSidebar: () => void;
  onChangeSelf: (participantId: number | null) => void;
  onToggleDrawer: (tab: Exclude<DrawerTab, null>) => void;
}

export function ChatHeader({
  sidebarOpen,
  chat,
  participants,
  activeDrawer,
  t,
  onToggleSidebar,
  onChangeSelf,
  onToggleDrawer,
}: ChatHeaderProps) {
  return (
    <header className="chat-header">
      <div className="chat-header-left">
        {!sidebarOpen && (
          <button
            type="button"
            className="icon-btn"
            onClick={onToggleSidebar}
            title={t.toggleSidebar}
            aria-label={t.toggleSidebar}
          >
            <PanelLeftOpen size={18} />
          </button>
        )}
        <div className="chat-header-title" title={chat ? chat.title : t.appName}>
          {chat ? chat.title : t.appName}
        </div>
      </div>

      {chat && (
        <div className="chat-header-right">
          <select
            className="who-select"
            aria-label={t.whoAmI}
            title={t.whoAmI}
            value={chat.self_participant_id ?? ""}
            onChange={(e) => {
              const v = e.target.value;
              onChangeSelf(v === "" ? null : Number(v));
            }}
          >
            <option value="">{t.noneSelected}</option>
            {participants.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <div className="chat-header-actions">
            <button
              type="button"
              className={`icon-btn ${activeDrawer === "search" ? "active" : ""}`}
              title={t.search}
              aria-label={t.search}
              onClick={() => onToggleDrawer("search")}
            >
              <Search size={17} />
            </button>
            <button
              type="button"
              className={`icon-btn ${activeDrawer === "dates" ? "active" : ""}`}
              title={t.dateJump}
              aria-label={t.dateJump}
              onClick={() => onToggleDrawer("dates")}
            >
              <Calendar size={17} />
            </button>
            <button
              type="button"
              className={`icon-btn ${activeDrawer === "starred" ? "active" : ""}`}
              title={t.starred}
              aria-label={t.starred}
              onClick={() => onToggleDrawer("starred")}
            >
              <Star size={17} />
            </button>
            <button
              type="button"
              className={`icon-btn ${activeDrawer === "gallery" ? "active" : ""}`}
              title={t.mediaGallery}
              aria-label={t.mediaGallery}
              onClick={() => onToggleDrawer("gallery")}
            >
              <Images size={17} />
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
