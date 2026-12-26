# NekoParse — Project State

**Repository:** `https://github.com/mkkurisu/NekoParse`  
**License:** `GPL-3.0-or-later`  
**Package / App ID:** `io.github.mkkurisu.nekoparse`  

## Current Architecture

1. **`core/`** (`github.com/mkkurisu/NekoParse/core`)
   - Pure-Go SQLite (`modernc.org/sqlite`) with FTS5 (`unicode61`) + Turkish-aware substring fallback.
   - Streaming WhatsApp `.txt` parser (Android & iOS TR/EN/DE 12h/24h, invisible Unicode stripping, multiline bodies, edited/deleted/view-once flags).
   - High-speed batched bulk importer (`ImportZip`, `ImportZipReader`, `ImportFolder` with zero-copy `copyMedia=false` support).
   - Traversal-safe HTTP Range media handler (`core/media`) with `.opus` (`audio/ogg; codecs=opus`) and media MIME detection.
   - `gomobile`-ready JSON facade (`core/mobilebridge`).

2. **`desktop/`** (`github.com/mkkurisu/NekoParse/desktop`)
   - Wails v2 Go backend (`1024x600`, min `720x480`, dark `#0a0a0c`).
   - Ephemeral loopback HTTP Range media server (`127.0.0.1:0`, per-launch 16-byte random hex token at `/m/<token>/<chatID>/<filename>`).
   - React 19 + strict TypeScript + Vite (`pnpm`) offline desktop UI (`lucide-react`, zero remote CDNs/SDKs).
   - 5 built-in themes (`liquid-glass`, `amoled`, `obsidian`, `whatsapp-dark`, `clean-light`), explicit-apply custom accent color, Low-End Performance Mode.
   - Full `tr` / `en` / `de` localization, zero-copy folder linking, last-read resume, paginated FTS5 search, Date Jump calendar, Starred list, 6-tab Media Gallery (no `<video>` in grid), zoomable Lightbox.

3. **`assets/` & `fastlane/`**
   - Dual-icon production assets generated from local reference graphics with transparent exterior corners and intact protruding cat ear.
   - F-Droid / IzzyOnDroid fastlane metadata (`en-US`, `tr-TR`, `de-DE`).

4. **`.github/workflows/`**
   - `ci.yml`: `go-core-test`, `frontend` (`pnpm typecheck` + `pnpm build`), `go-desktop-test` (`ubuntu-22.04` WebKitGTK 4.1).
   - `build.yml`: `build-linux` (`.deb`, `.AppImage`, `.tar.gz`, raw binary) + `build-windows` (NSIS installer `.exe`, portable `.exe`) + tag `release`.

## Phase Status

- **Phase 1 (Complete):** Clean-slate repository bootstrap, `core/` retargeting, dual-icon pipeline, Wails v2 desktop app, CI & packaging workflows.
- **Phase 1.5 (Complete):** Desktop frontend stability & UX bugfix pass — eliminated `lastReadSeq` reload/scroll-teleport loop and black flashes, added gallery lightbox & message-jump controls, fixed `.opus` audio player layout, rendered FTS5 `[term]` snippets as `<mark>` highlights, enforced solid opaque low-end surfaces + `color-scheme`, fixed floating jump button bubble clearance + segmented page-size selector, constrained broken media frames, and guarded non-editable right-click menus.
- **Phase 1.6 (Complete):** Desktop & Core polish — centered Telegram-style `860px` chat column, OS external player (`OpenMediaExternal`) + codec fallback + clickable documents + Windows GPU/dark options, Lightbox audio playback & `--:--` unknown duration metadata, sender-filtered Media Gallery (`senderID`), seeking pure-Go MP4 header inspector (`core/importer/mp4meta.go`) + automatic existing-DB GIF backfill (`core/db/backfill.go`, `core/importer/backfill.go`), inline Month/Year picker in Date Jump, 100% opaque theme-matched low-end surfaces + compact hex accent input, live `StarredPanel` sync (`starVersion`), and Lightbox auto-pagination.
- **Phase 1.7 (Complete):** Video/GIF cover thumbnails & UX stability — keyed Lightbox media element mounting (`key={current.id}`) fixing blank `0:00` video slides, persistent disk thumbnail cache (`desktop/thumbs.go`, `thumbs_ffmpeg.go`, `/t/<token>/` route, `SaveVideoThumb` IPC) + lazy sequential offscreen canvas poster generator (`videoThumbQueue.ts`, `VideoThumb.tsx`) integrated in `MediaGalleryPanel` & `MediaContent`, viewport-center user-scroll-only `useLastRead` + 700ms `ResizeObserver` scroll pinning (`useFeedScrollPin.ts`), gallery stale total reset, view-once/media fallback previews in `StarredPanel` & `SearchPanel`, and localized `<Media omitted>` pills (`tr`, `en`, `de`).
- **Phase 1.8 (Complete):** Timezone UTC wall-clock consistency (`format.ts`, `DateJumpPanel.tsx`), strict MP4 audio (`soun`) & HEVC (`hvc1`/`hev1`) GIF classifier + versioned one-time backfill (`mp4_classify_v2`), sender name/phone search (`core/db/search.go`, `CleanSenderName`), media-only sender filter with counts (`ListMediaSenders`) & clean chat titles, WhatsApp Poll cards (`PollCard.tsx`) & multiline `pre-line` previews, accurate empty-placeholder labels & trailing blank line trim, scrollable Settings modal layout, and optional system-FFmpeg `/v/<token>/` H.264/AAC transcode fallback (`desktop/transcode.go`, `HasSystemFFmpeg`, `HideWindow` proc helper, Lightbox fallback + codec hint).
- **Phase 1.8.1 (Complete):** Native UTF-16 `ShellExecuteW` Windows file launch (`desktop/open_windows.go`, `open_other.go`), NFC/NFD & invisible-mark tolerant media resolver (`core/media/resolve.go`) shared across `/m/`, `/t/`, `/v/`, and `OpenMediaExternal` + visible `ToastBanner` error feedback, flex-safe `.chat-header` preventing right-side button clipping, portable + `PATH` `findFFmpeg()` discovery (`desktop/ffmpeg.go`) & `videoWidth === 0` black-frame HEVC fallback in `LightboxStageContent.tsx`, multiline `<Media omitted>` + caption/filename rendering and localized deleted-message placeholders (`MessageBubble`, `SearchPanel`, `StarredPanel`), and one-time legacy chat title cleanup (`core/db/title_cleanup.go`).
- **Phase 1.9 (Complete — Desktop Phase 1 Beta Ready: `v1.0.0-beta.1`):** Integrated Zippi the Neko animated mascot (`zippi_the_neko_zip_open.gif` / `zippi_the_neko_zip_parse.gif`) into `ImportProgressBanner.tsx` with `--accent-soft` dark/AMOLED outline glow and Low-End static brand icon fallback (and mirrored GIFs to `assets/mascot/` for Android reuse), plus 0-byte corrupted WhatsApp media guard returning HTTP `422` + `X-NekoParse-Error: empty-file` across `/m/`, `/t/`, `/v/`, and `OpenMediaExternal` with localized `Lightbox` / `ToastBanner` messaging (`tr`, `en`, `de`) and skipped FFmpeg transcoding.
- **Phase 1.9.1 (Complete — Linux Stability, WebKitGTK UI & Packaging Hardening):** Added early `WEBKIT_DISABLE_DMABUF_RENDERER=1` + `--software-render` Linux guard (`desktop/webkit_env.go`, `webkit_linux.go`), scroll layer isolation (`contain: layout style;`), accessible portal `ThemedSelect.tsx` + `ToggleSwitchRow.tsx` (`role="switch"`), clean color picker framing, isolated Lightbox `/v/` transcoding with HTTP `500`/`504` separation and Linux GStreamer diagnostic messaging (`gstreamer1.0-plugins-good`, `gstreamer1.0-plugins-bad`, `gstreamer1.0-libav`), TR/EN/DE type-specific & same-line omitted media parsing (`messageFormat.ts`), smart `"Siz"`/`"You"`/`"Du"` default perspective, conditional `Frosted Glass` translucency (Windows Acrylic, Linux Hyprland/`NEKOPARSE_TRANSLUCENT`/experimental persisted toggle, zero CGo Wayland/X11 libs), NixOS `flake.nix` `devShells.default`, and single-`.deb` tilde pre-release + `Recommends`/`Suggests` assertions in `build.yml`.
- **Phase 1.9.2 (Complete — Persistent Per-Chat Scroll State & Global SVG Wallpapers):** Added idempotent SQLite `chat_scroll_state` table (`core/db/scroll_state.go`, cascade + explicit `DeleteChat` cleanup, `scroll_state_test.go`), validated Wails IPC bindings (`desktop/app_scroll.go`, `app_scroll_test.go`), race-free per-chat scroll persistence with in-memory cache, monotonic load token, restore lock, priority jump handling, stale-anchor fallback, 450ms debounce, and `pagehide`/`beforeunload`/`visibilitychange` flush (`useChatScrollPersistence.ts`, `chatFeedLoader.ts`, `useChatFeed.ts`, `useFeedScrollPin.ts`; replaced `useLastRead.ts`), `data-message-id` anchors & stable image placeholder sizing, plus isolated pure-geometric SVG wallpaper system (`wallpaperPatterns.ts`, `ChatWallpaper.tsx`, `WallpaperPicker.tsx`, `wallpaper.css`) with 5 seamless `currentColor` patterns (`neko-doodle`, `sakura-paws`, `cyber-grid`, `manga-halftone`, `minimal-origami`), collision-safe `idPrefix`, pattern-only opacity (`2%`–`25%`, default `8%`), zero blur/turbulence filters, and full `tr`/`en`/`de` localization.
- **Phase 2 (Next):** Native Android app (`android/`) in Kotlin + Jetpack Compose + `gomobile` `.aar` + Media3 + Coil (`io.github.mkkurisu.nekoparse`).

## Local Verification Commands

- `core/`: `go vet ./...` and `go test ./...`
- `desktop/frontend/`: `pnpm.cmd typecheck` and `pnpm.cmd build`
- `desktop/`: `go vet ./...` and `go test ./...`
