export type MediaType =
  | "image"
  | "gif"
  | "video"
  | "audio"
  | "sticker"
  | "document";

export type GalleryCategory = MediaType;

export interface ChatRecord {
  id: string;
  title: string;
  media_root_path: string;
  self_participant_id: number | null;
  last_read_seq_id: number | null;
  message_count: number;
  created_at_ms: number;
}

export interface ChatScrollState {
  chat_id: string;
  anchor_message_id: number;
  pixel_offset: number;
  at_bottom: boolean;
  updated_at: number;
}

export interface Participant {
  id: number;
  chat_id: string;
  name: string;
  message_count: number;
}

export interface MediaSenderCount {
  id: number;
  name: string;
  media_count: number;
}

export interface MessageRecord {
  id: number;
  chat_id: string;
  seq_id: number;
  timestamp_ms: number;
  date_key: string;
  sender_id: number | null;
  sender_name: string | null;
  body: string;
  media_filename: string | null;
  media_type: MediaType | null;
  is_starred: boolean;
  is_system: boolean;
  is_edited: boolean;
  is_deleted: boolean;
  is_empty_placeholder: boolean;
}

export type PageMode = "latest" | "oldest" | "before" | "after" | "around";

export interface PageQuery {
  mode: PageMode;
  anchor_seq: number;
  page_size: number;
}

export interface PageResult {
  messages: MessageRecord[];
  has_more_before: boolean;
  has_more_after: boolean;
  total_count: number;
}

export interface SearchHit {
  message: MessageRecord;
  snippet: string;
}

export interface SearchResult {
  items: SearchHit[];
  total: number;
  has_more: boolean;
}

export interface DateCount {
  date_key: string;
  first_seq_id: number;
  count: number;
}

export interface GalleryPage {
  items: MessageRecord[];
  total: number;
  has_more: boolean;
}

export interface ImportProgress {
  stage: string;
  current: number;
  total: number;
  message: string;
}

export interface ImportSummary {
  chat: ChatRecord;
  participant_count: number;
  media_bound_count: number;
  skipped_lines: number;
}

export type OmittedMediaKind =
  | "generic"
  | "image"
  | "video"
  | "sticker"
  | "audio"
  | "gif"
  | "document"
  | "contact"
  | "album";

export interface PlatformInfo {
  os: string;
  mediaOrigin: string;
  windowTranslucent: boolean;
}

export type ThemeId =
  | "frosted-glass"
  | "amoled"
  | "obsidian"
  | "classic-dark"
  | "clean-light";

export type Locale = "tr" | "en" | "de";
export type PageSizeOption = 50 | 100 | 150 | 200 | 300 | 500;
export type DefaultOpenOrder = "oldest" | "latest";
export type WallpaperPattern =
  | "none"
  | "neko-doodle"
  | "sakura-paws"
  | "cyber-grid"
  | "manga-halftone"
  | "minimal-origami";

export interface AppSettings {
  theme: ThemeId;
  accentColor: string;
  lowEndMode: boolean;
  locale: Locale;
  pageSize: PageSizeOption;
  defaultOpenOrder: DefaultOpenOrder;
  lastActiveChatId: string | null;
  wallpaperPattern: WallpaperPattern;
  wallpaperOpacity: number;
}

export type DrawerTab = "search" | "dates" | "starred" | "gallery" | null;
