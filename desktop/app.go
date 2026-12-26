package main

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"sync"

	"github.com/mkkurisu/NekoParse/core/db"
	"github.com/mkkurisu/NekoParse/core/importer"
	wailsruntime "github.com/wailsapp/wails/v2/pkg/runtime"
)

// PlatformInfo describes host runtime details needed by the frontend.
type PlatformInfo struct {
	OS                string `json:"os"`
	MediaOrigin       string `json:"mediaOrigin"`
	WindowTranslucent bool   `json:"windowTranslucent"`
}

// App exposes NekoParse desktop services to the Wails frontend.
type App struct {
	ctx               context.Context
	db                *db.Database
	mediaServer       *MediaServer
	thumbs            *ThumbCache
	transcoder        *TranscodeCache
	chatsDir          string
	initErr           error
	windowTranslucent bool
	gifBackfillMu     sync.Mutex
	gifBackfilled     map[string]bool
}

// NewApp constructs an unstarted App instance.
func NewApp(windowTranslucent bool) *App {
	return &App{
		windowTranslucent: windowTranslucent,
		gifBackfilled:     make(map[string]bool),
	}
}

func (a *App) startup(ctx context.Context) {
	a.ctx = ctx

	cfgDir, err := os.UserConfigDir()
	if err != nil {
		a.initErr = fmt.Errorf("resolve user config dir: %w", err)
		return
	}
	baseDir := filepath.Join(cfgDir, "NekoParse")
	chatsDir := filepath.Join(baseDir, "chats")
	if err := os.MkdirAll(chatsDir, 0o755); err != nil {
		a.initErr = fmt.Errorf("create chats dir: %w", err)
		return
	}
	thumbsDir := filepath.Join(baseDir, "thumbs")
	if err := os.MkdirAll(thumbsDir, 0o755); err != nil {
		a.initErr = fmt.Errorf("create thumbs dir: %w", err)
		return
	}
	transcodeDir := filepath.Join(baseDir, "transcode")
	if err := os.MkdirAll(transcodeDir, 0o755); err != nil {
		a.initErr = fmt.Errorf("create transcode dir: %w", err)
		return
	}

	database, err := db.Open(filepath.Join(baseDir, "nekoparse.db"))
	if err != nil {
		a.initErr = fmt.Errorf("open database: %w", err)
		return
	}

	thumbs := NewThumbCache(thumbsDir, database)
	transcoder := NewTranscodeCache(transcodeDir, database)
	ms, err := NewMediaServer(database, thumbs, transcoder)
	if err != nil {
		_ = database.Close()
		a.initErr = fmt.Errorf("start media server: %w", err)
		return
	}

	a.chatsDir = chatsDir
	a.db = database
	a.thumbs = thumbs
	a.transcoder = transcoder
	a.mediaServer = ms
}

func (a *App) shutdown(_ context.Context) {
	if a.mediaServer != nil {
		_ = a.mediaServer.Close()
		a.mediaServer = nil
	}
	if a.db != nil {
		_ = a.db.Close()
		a.db = nil
	}
}

func (a *App) requireDB() (*db.Database, error) {
	if a.initErr != nil {
		return nil, a.initErr
	}
	if a.db == nil {
		return nil, errors.New("database is not initialized")
	}
	return a.db, nil
}

// GetPlatformInfo returns the host OS, media origin, and native translucency state.
func (a *App) GetPlatformInfo() PlatformInfo {
	return PlatformInfo{
		OS:                runtime.GOOS,
		MediaOrigin:       a.mediaServer.Origin(),
		WindowTranslucent: a.windowTranslucent,
	}
}

// ExitApp closes the desktop application window cleanly.
func (a *App) ExitApp() {
	if a.ctx != nil {
		wailsruntime.Quit(a.ctx)
	}
}

func (a *App) ensureChatGIFBackfill(database *db.Database, chatID string) {
	a.gifBackfillMu.Lock()
	if a.gifBackfilled == nil {
		a.gifBackfilled = make(map[string]bool)
	}
	done := a.gifBackfilled[chatID]
	a.gifBackfillMu.Unlock()
	if done {
		return
	}
	if _, err := importer.BackfillChatGIFs(database, chatID); err == nil {
		a.gifBackfillMu.Lock()
		a.gifBackfilled[chatID] = true
		a.gifBackfillMu.Unlock()
	}
}

func (a *App) clearChatGIFBackfill(chatID string) {
	a.gifBackfillMu.Lock()
	delete(a.gifBackfilled, chatID)
	a.gifBackfillMu.Unlock()
}
