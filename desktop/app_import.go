package main

import (
	"context"
	"errors"

	"github.com/mkkurisu/NekoParse/core/importer"
	"github.com/mkkurisu/NekoParse/core/models"
	wailsruntime "github.com/wailsapp/wails/v2/pkg/runtime"
)

// PickZipFile opens a native file dialog filtered to WhatsApp .zip exports.
func (a *App) PickZipFile() (string, error) {
	if a.ctx == nil {
		return "", errors.New("application context unavailable")
	}
	return wailsruntime.OpenFileDialog(a.ctx, wailsruntime.OpenDialogOptions{
		Filters: []wailsruntime.FileFilter{
			{DisplayName: "ZIP Archives (*.zip)", Pattern: "*.zip"},
		},
	})
}

// PickFolder opens a native directory picker for extracted WhatsApp chat folders.
func (a *App) PickFolder() (string, error) {
	if a.ctx == nil {
		return "", errors.New("application context unavailable")
	}
	return wailsruntime.OpenDirectoryDialog(a.ctx, wailsruntime.OpenDialogOptions{})
}

// ImportZip extracts and indexes a WhatsApp .zip archive into managed app storage.
func (a *App) ImportZip(path string) (models.ImportSummary, error) {
	database, err := a.requireDB()
	if err != nil {
		return models.ImportSummary{}, err
	}
	ctx := a.ctx
	if ctx == nil {
		ctx = context.Background()
	}
	return importer.ImportZip(ctx, database, a.chatsDir, path, a.emitProgress)
}

// ImportFolder indexes an extracted folder; copyMedia=false links media in-place without copying.
func (a *App) ImportFolder(path string, copyMedia bool) (models.ImportSummary, error) {
	database, err := a.requireDB()
	if err != nil {
		return models.ImportSummary{}, err
	}
	ctx := a.ctx
	if ctx == nil {
		ctx = context.Background()
	}
	return importer.ImportFolder(ctx, database, a.chatsDir, path, copyMedia, a.emitProgress)
}

func (a *App) emitProgress(p models.ImportProgress) {
	if a.ctx != nil {
		wailsruntime.EventsEmit(a.ctx, "import-progress", p)
	}
}
