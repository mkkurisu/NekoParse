import { useState } from "react";
import {
  FileArchive,
  FolderOpen,
  PanelLeftClose,
  Settings,
  Trash2,
} from "lucide-react";
import { formatMessage, type Translations } from "../i18n";
import type { ChatRecord, Locale } from "../types/models";
import { formatNumber } from "../utils/format";

interface SidebarProps {
  open: boolean;
  chats: ChatRecord[];
  activeChatId: string | null;
  importing: boolean;
  locale: Locale;
  t: Translations;
  onCollapse: () => void;
  onImportZip: () => void;
  onImportFolder: () => void;
  onSelectChat: (chatId: string) => void;
  onDeleteChat: (chatId: string) => void;
  onOpenSettings: () => void;
}

export function Sidebar({
  open,
  chats,
  activeChatId,
  importing,
  locale,
  t,
  onCollapse,
  onImportZip,
  onImportFolder,
  onSelectChat,
  onDeleteChat,
  onOpenSettings,
}: SidebarProps) {
  const [confirmTarget, setConfirmTarget] = useState<ChatRecord | null>(null);

  return (
    <>
      <aside className={`sidebar ${open ? "" : "collapsed"}`}>
        <div className="sidebar-top">
          <div className="sidebar-brand-row">
            <div className="brand-title">
              <span className="brand-dot" />
              <span>{t.appName}</span>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={onCollapse}
              title={t.toggleSidebar}
              aria-label={t.toggleSidebar}
            >
              <PanelLeftClose size={17} />
            </button>
          </div>
          <div className="import-actions">
            <button
              type="button"
              className="btn btn-accent"
              disabled={importing}
              onClick={onImportZip}
            >
              <FileArchive size={15} />
              <span>{t.importZip}</span>
            </button>
            <button
              type="button"
              className="btn"
              disabled={importing}
              onClick={onImportFolder}
            >
              <FolderOpen size={15} />
              <span>{t.importFolder}</span>
            </button>
          </div>
        </div>

        <div className="sidebar-section-label">{t.chatsHeading}</div>

        <div className="chat-list">
          {chats.length === 0 ? (
            <div style={{ padding: "12px 10px", color: "var(--text-muted)", fontSize: 12.5 }}>
              {t.noChatsYet}
            </div>
          ) : (
            chats.map((chat) => {
              const selected = chat.id === activeChatId;
              return (
                <div
                  key={chat.id}
                  className={`chat-item ${selected ? "selected" : ""}`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectChat(chat.id)}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      border: "none",
                      background: "transparent",
                      padding: 0,
                      textAlign: "left",
                    }}
                  >
                    <div className="chat-item-meta">
                      <div className="chat-item-title">{chat.title}</div>
                      <div className="chat-item-count">
                        {formatMessage(t.messagesCount, {
                          count: formatNumber(chat.message_count, locale),
                        })}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    title={t.deleteChat}
                    aria-label={t.deleteChat}
                    onClick={(e) => {
                      e.stopPropagation();
                      setConfirmTarget(chat);
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="sidebar-footer">
          <button type="button" className="btn" onClick={onOpenSettings} style={{ width: "100%" }}>
            <Settings size={15} />
            <span>{t.settings}</span>
          </button>
        </div>
      </aside>

      {confirmTarget && (
        <div
          className="modal-backdrop"
          onClick={() => setConfirmTarget(null)}
        >
          <div
            className="modal-dialog"
            style={{ maxWidth: 400 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">{t.confirmDeleteTitle}</div>
            <div className="modal-body">
              <p style={{ margin: 0, color: "var(--text-secondary)" }}>
                {formatMessage(t.confirmDeleteBody, { title: confirmTarget.title })}
              </p>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn"
                onClick={() => setConfirmTarget(null)}
              >
                {t.cancel}
              </button>
              <button
                type="button"
                className="btn btn-accent"
                onClick={() => {
                  const id = confirmTarget.id;
                  setConfirmTarget(null);
                  onDeleteChat(id);
                }}
              >
                {t.confirm}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
