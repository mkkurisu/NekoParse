<div align="center">

<img src="assets/icons/nekoparse-brand-512.png" alt="NekoParse" width="180" height="180" />

# NekoParse

**Offline, privacy-first WhatsApp chat export viewer & archive manager.**  
Turn raw exported `.zip` archives and `.txt` + media folders into a fast, searchable conversation experience powered by a shared Go + SQLite FTS5 core.

[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)
[![Release: v1.0.0-beta.1](https://img.shields.io/badge/Release-v1.0.0--beta.1-orange.svg)](https://github.com/mkkurisu/NekoParse/releases/tag/v1.0.0-beta.1)
[![CI](https://github.com/mkkurisu/NekoParse/actions/workflows/ci.yml/badge.svg)](https://github.com/mkkurisu/NekoParse/actions/workflows/ci.yml)
![Go](https://img.shields.io/badge/Core-Go%20%2B%20SQLite%20FTS5-00ADD8?logo=go&logoColor=white)
![Wails](https://img.shields.io/badge/Desktop-Wails%20v2-DF0000)
![Platforms](https://img.shields.io/badge/Platforms-Windows%20%7C%20Linux%20%7C%20Android%20(Planned)-222222)

**[Download Desktop Beta (`v1.0.0-beta.1`)](https://github.com/mkkurisu/NekoParse/releases/tag/v1.0.0-beta.1)** — Windows (`.exe` / NSIS) & Linux (`.deb`, `.AppImage`, `.tar.gz`, binary)

</div>

---

**NekoParse** parses massive WhatsApp exports locally into an indexed SQLite FTS5 database with zero cloud dependency—handling **200k+ messages and 2–3 GB `.zip` exports in ~1 minute** with a low memory footprint.

## Meet Zippi the Neko

Meet **Zippi** (**Zippi the Neko**), NekoParse's official mascot who unpacks archives and chews through hundreds of thousands of messages beside the import progress bar (and automatically switches to a static icon in **Low-End Performance Mode**).

<div align="center">
<table>
  <tr>
    <td align="center">
      <img src="assets/mascot/zippi_the_neko_zip_open.gif" alt="Zippi the Neko opening archive" height="120" /><br />
      <sub><b>Opening &amp; scanning archives</b></sub>
    </td>
    <td align="center">
      <img src="assets/mascot/zippi_the_neko_zip_parse.gif" alt="Zippi the Neko parsing messages" height="120" /><br />
      <sub><b>Parsing &amp; indexing messages</b></sub>
    </td>
  </tr>
</table>
</div>

## Features (Desktop v1.0.0-beta.1 — Windows & Linux)

- **High-Speed Import:** Direct `.zip` and zero-copy folder imports with stage-by-stage progress, group & 1:1 chat support, clean chat titles, WhatsApp Poll cards, and localized placeholders for deleted, omitted, view-once, or 0-byte corrupted export media.
- **Instant Search & Navigation:** SQLite FTS5 search across both message bodies and sender names/phone numbers, Date Jump with active-only Month/Year picker, Starred messages with live sync, **"Who am I?"** sender alignment, and persistent last-read position per chat.
- **Rich Media Gallery & Lightbox:** 6 dedicated tabs (Photos, GIFs, Videos, Audio, Stickers, Documents) with per-sender filtering, cached video/GIF cover thumbnails, zoomable Lightbox, inline `.opus` audio player (`1x` / `1.5x` / `2x`), and native system file/player launch (`ShellExecuteW` on Windows, `xdg-open` on Linux).
- **Themes & Accessibility:** 5 built-in themes (`Frosted Glass`, `AMOLED Black`, `Obsidian Dark`, `WhatsApp Classic Dark`, `Clean Light`), custom accent colors, Low-End Performance Mode (opaque surfaces, zero blur/GIF overhead), and full `TR` / `EN` / `DE` localization.

## Optional FFmpeg & Platform Notes

- **Optional FFmpeg (No Bloat):** NekoParse stays lightweight by **not** bundling FFmpeg binaries. If you want in-app playback and cover thumbnails for HEVC/H.265 phone videos, either install `ffmpeg` on your system `PATH` or drop `ffmpeg.exe` / `ffmpeg` right next to the NekoParse executable (or inside `bin/`).
- **Linux Runtime Dependencies:** Requires `libgtk-3-0` and `libwebkit2gtk-4.1-0` (WebKitGTK), plus GStreamer plugins (`gstreamer1.0-plugins-good`, `gstreamer1.0-plugins-bad`, `gstreamer1.0-libav`) for in-app audio/video playback, and optional `ffmpeg`.

## Architecture & Roadmap

- `core/` — Standalone Go module (`github.com/mkkurisu/NekoParse/core`): pure-Go SQLite (`modernc.org/sqlite`) + FTS5, streaming WhatsApp parser, batched bulk importer, HTTP Range media handler, and `gomobile` facade.
- `desktop/` — Wails v2 Go backend + strict TypeScript / React / Vite (`pnpm`) offline UI for Windows & Linux.
- `assets/` — Brand icons, desktop/store graphics, and shared Zippi mascot animations (`assets/mascot/`).
- `fastlane/` — F-Droid / IzzyOnDroid metadata (`en-US`, `tr-TR`, `de-DE`).

### Roadmap
- [x] **Phase 1:** Shared Go core + Wails Desktop app (Windows & Linux — `v1.0.0-beta.1` released)
- [ ] **Phase 2:** Native Android app (Kotlin + Jetpack Compose + `gomobile` Go core)

## Building from Source

### Prerequisites
- **Go** `1.22+`
- **Node.js** `20+` & **pnpm**
- **Wails CLI v2:** `go install github.com/wailsapp/wails/v2/cmd/wails@v2.11.0`
- **Linux only:** `libgtk-3-dev`, `libwebkit2gtk-4.1-dev`, `pkg-config`

### Test Core & Build Desktop
```bash
# Core tests
cd core
go vet ./...
go test ./...

# Desktop build (from desktop/)
cd ../desktop
wails build -clean                 # Windows
wails build -tags webkit2_41 -clean  # Linux
```

### NixOS (`nix develop`)
```bash
nix develop
cd desktop
wails build -tags webkit2_41 -clean
# Pass --software-render if running on a VM or GPU driver with WebKitGTK compositing issues
./build/bin/nekoparse --software-render
```

## Privacy & License

All parsing, indexing, and media playback happen strictly offline on your device—no telemetry, no analytics, and no remote CDNs.  
Licensed under the [GNU General Public License v3.0 or later](LICENSE) (`GPL-3.0-or-later`).
