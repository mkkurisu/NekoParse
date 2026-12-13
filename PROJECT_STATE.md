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
- **Phase 2 (Next — Do Not Start Yet):** Native Android app (`android/`) in Kotlin + Jetpack Compose + `gomobile` `.aar` + Media3 + Coil (`io.github.mkkurisu.nekoparse`).

## Local Verification Commands

- `core/`: `go vet ./...` and `go test ./...`
- `desktop/frontend/`: `pnpm.cmd typecheck` and `pnpm.cmd build`
- `desktop/`: `go vet ./...` and `go test ./...`
