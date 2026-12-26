import type {
  ChatRecord,
  ChatScrollState,
  DateCount,
  GalleryCategory,
  GalleryPage,
  ImportProgress,
  ImportSummary,
  MediaSenderCount,
  MessageRecord,
  PageQuery,
  PageResult,
  Participant,
  PlatformInfo,
  SearchResult,
} from "../types/models";

interface WailsAppAPI {
  GetPlatformInfo(): Promise<PlatformInfo>;
  ExitApp(): Promise<void>;
  PickZipFile(): Promise<string>;
  PickFolder(): Promise<string>;
  PickAndImportZip(zipFilterLabel: string, allFilesFilterLabel: string): Promise<ImportSummary | null>;
  PickAndImportFolder(copyMedia: boolean): Promise<ImportSummary | null>;
  ImportZip(path: string): Promise<ImportSummary>;
  ImportFolder(path: string, copyMedia: boolean): Promise<ImportSummary>;
  ListChats(): Promise<ChatRecord[]>;
  DeleteChat(chatID: string): Promise<void>;
  ListParticipants(chatID: string): Promise<Participant[]>;
  SetSelfParticipant(chatID: string, participantID: number | null): Promise<void>;
  SetLastReadSeq(chatID: string, seqID: number | null): Promise<void>;
  GetChatScrollState(chatID: string): Promise<ChatScrollState | null>;
  SaveChatScrollState(
    chatID: string,
    anchorMessageID: number,
    pixelOffset: number,
    atBottom: boolean
  ): Promise<void>;
  GetMessagesPage(chatID: string, query: PageQuery): Promise<PageResult>;
  SearchMessages(chatID: string, query: string, limit: number, offset: number): Promise<SearchResult>;
  ListAvailableDates(chatID: string): Promise<DateCount[]>;
  GetFirstSeqForDate(chatID: string, dateKey: string): Promise<number | null>;
  ToggleStar(chatID: string, messageID: number): Promise<boolean>;
  ListStarredMessages(chatID: string): Promise<MessageRecord[]>;
  ListMediaGallery(
    chatID: string,
    category: string,
    senderID: number,
    limit: number,
    offset: number
  ): Promise<GalleryPage>;
  ListMediaSenders(chatID: string, category: string): Promise<MediaSenderCount[]>;
  HasSystemFFmpeg(): Promise<boolean>;
  GetLinuxWindowTranslucency(): Promise<boolean>;
  SetLinuxWindowTranslucency(enabled: boolean): Promise<void>;
  OpenMediaExternal(chatID: string, filename: string): Promise<void>;
  SaveVideoThumb(chatID: string, filename: string, base64Jpeg: string): Promise<void>;
}

declare global {
  interface Window {
    go?: { main?: { App?: WailsAppAPI } };
    runtime?: {
      EventsOnMultiple?: (
        eventName: string,
        callback: (data: ImportProgress) => void,
        maxCallbacks: number
      ) => () => void;
      EventsOn?: (
        eventName: string,
        callback: (data: ImportProgress) => void
      ) => () => void;
    };
  }
}

function app(): WailsAppAPI {
  const api = window.go?.main?.App;
  if (!api) {
    throw new Error("Wails IPC runtime is unavailable");
  }
  return api;
}

export function buildMediaUrl(chatId: string, filename: string, mediaOrigin: string): string {
  const base = mediaOrigin.replace(/\/+$/, "");
  return `${base}/${encodeURIComponent(chatId)}/${encodeURIComponent(filename)}`;
}

export function buildThumbUrl(chatId: string, filename: string, mediaOrigin: string): string {
  const trimmed = mediaOrigin.replace(/\/+$/, "");
  if (!trimmed) {
    return "";
  }
  const base = trimmed.replace(/\/m\/([^/]+)$/, "/t/$1");
  return `${base}/${encodeURIComponent(chatId)}/${encodeURIComponent(filename)}`;
}

export function buildTranscodeUrl(chatId: string, filename: string, mediaOrigin: string): string {
  const trimmed = mediaOrigin.replace(/\/+$/, "");
  if (!trimmed) {
    return "";
  }
  const base = trimmed.replace(/\/m\/([^/]+)$/, "/v/$1");
  return `${base}/${encodeURIComponent(chatId)}/${encodeURIComponent(filename)}`;
}

export function onImportProgress(cb: (p: ImportProgress) => void): () => void {
  const rt = window.runtime;
  if (rt?.EventsOnMultiple) {
    return rt.EventsOnMultiple("import-progress", cb, -1);
  }
  if (rt?.EventsOn) {
    return rt.EventsOn("import-progress", cb);
  }
  return () => {};
}

export const desktopClient = {
  getPlatformInfo: () => app().GetPlatformInfo(),
  exitApp: () => app().ExitApp(),
  pickZipFile: () => app().PickZipFile(),
  pickFolder: () => app().PickFolder(),
  pickAndImportZip: (zipFilterLabel: string, allFilesFilterLabel: string) =>
    app().PickAndImportZip(zipFilterLabel, allFilesFilterLabel),
  pickAndImportFolder: (copyMedia = false) => app().PickAndImportFolder(copyMedia),
  importZip: (path: string) => app().ImportZip(path),
  importFolder: (path: string, copyMedia = false) => app().ImportFolder(path, copyMedia),
  listChats: () => app().ListChats(),
  deleteChat: (chatId: string) => app().DeleteChat(chatId),
  listParticipants: (chatId: string) => app().ListParticipants(chatId),
  setSelfParticipant: (chatId: string, participantId: number | null) =>
    app().SetSelfParticipant(chatId, participantId),
  setLastReadSeq: (chatId: string, seqId: number | null) =>
    app().SetLastReadSeq(chatId, seqId),
  getChatScrollState: (chatId: string) => app().GetChatScrollState(chatId),
  saveChatScrollState: (
    chatId: string,
    anchorMessageId: number,
    pixelOffset: number,
    atBottom: boolean
  ) => app().SaveChatScrollState(chatId, anchorMessageId, pixelOffset, atBottom),
  getMessagesPage: (chatId: string, query: PageQuery) =>
    app().GetMessagesPage(chatId, query),
  searchMessages: (chatId: string, query: string, limit: number, offset: number) =>
    app().SearchMessages(chatId, query, limit, offset),
  listAvailableDates: (chatId: string) => app().ListAvailableDates(chatId),
  getFirstSeqForDate: (chatId: string, dateKey: string) =>
    app().GetFirstSeqForDate(chatId, dateKey),
  toggleStar: (chatId: string, messageId: number) => app().ToggleStar(chatId, messageId),
  listStarredMessages: (chatId: string) => app().ListStarredMessages(chatId),
  listMediaGallery: (
    chatId: string,
    category: GalleryCategory | "",
    senderId: number,
    limit: number,
    offset: number
  ) => app().ListMediaGallery(chatId, category, senderId, limit, offset),
  listMediaSenders: (chatId: string, category: GalleryCategory | "") =>
    app().ListMediaSenders(chatId, category),
  hasSystemFFmpeg: () => app().HasSystemFFmpeg(),
  getLinuxWindowTranslucency: () => app().GetLinuxWindowTranslucency(),
  setLinuxWindowTranslucency: (enabled: boolean) => app().SetLinuxWindowTranslucency(enabled),
  openMediaExternal: (chatId: string, filename: string) =>
    app().OpenMediaExternal(chatId, filename),
  saveVideoThumb: (chatId: string, filename: string, base64Jpeg: string) =>
    app().SaveVideoThumb(chatId, filename, base64Jpeg),
};
