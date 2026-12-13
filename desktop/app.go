package main

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"runtime"

	"github.com/mkkurisu/NekoParse/core/db"
	wailsruntime "github.com/wailsapp/wails/v2/pkg/runtime"
)

// PlatformInfo describes host runtime details needed by the frontend.
type PlatformInfo struct {
	OS          string `json:"os"`
	MediaOrigin string `json:"mediaOrigin"`
}

// App exposes NekoParse desktop services to the Wails frontend.
type App struct {
	ctx         context.Context
	db          *db.Database
	mediaServer *MediaServer
	chatsDir    string
	initErr     error
}

// NewApp constructs an unstarted App instance.
func NewApp() *App {
	return &App{}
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

	database, err := db.Open(filepath.Join(baseDir, "nekoparse.db"))
	if err != nil {
		a.initErr = fmt.Errorf("open database: %w", err)
		return
	}

	ms, err := NewMediaServer(database)
	if err != nil {
		_ = database.Close()
		a.initErr = fmt.Errorf("start media server: %w", err)
		return
	}

	a.chatsDir = chatsDir
	a.db = database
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

// GetPlatformInfo returns the host OS and authenticated loopback media origin.
func (a *App) GetPlatformInfo() PlatformInfo {
	return PlatformInfo{
		OS:          runtime.GOOS,
		MediaOrigin: a.mediaServer.Origin(),
	}
}

// ExitApp closes the desktop application window cleanly.
func (a *App) ExitApp() {
	if a.ctx != nil {
		wailsruntime.Quit(a.ctx)
	}
}
