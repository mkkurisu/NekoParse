package main

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"github.com/mkkurisu/NekoParse/core/importer"
	"github.com/mkkurisu/NekoParse/core/models"
	wailsruntime "github.com/wailsapp/wails/v2/pkg/runtime"
)

const (
	errCodeNotZip         = "ERR_NOT_ZIP"
	errCodeUnreadablePath = "ERR_UNREADABLE_PATH"
)

func zipDialogFilters(zipLabel, allFilesLabel string) []wailsruntime.FileFilter {
	if strings.TrimSpace(zipLabel) == "" {
		zipLabel = "ZIP Archives (*.zip)"
	}
	if strings.TrimSpace(allFilesLabel) == "" {
		allFilesLabel = "All Files (*)"
	}
	return []wailsruntime.FileFilter{
		{DisplayName: zipLabel, Pattern: "*.zip;*.ZIP"},
		{DisplayName: allFilesLabel, Pattern: "*"},
	}
}

func isZipPath(p string) bool {
	return strings.EqualFold(filepath.Ext(p), ".zip")
}

func validatePickedPath(p string, requireZip bool) error {
	if requireZip && !isZipPath(p) {
		return errors.New(errCodeNotZip)
	}
	if _, err := os.Stat(p); err != nil {
		return fmt.Errorf("%s: %w", errCodeUnreadablePath, err)
	}
	return nil
}

// PickZipFile opens a native file dialog filtered to WhatsApp .zip exports.
func (a *App) PickZipFile() (string, error) {
	if a.ctx == nil {
		return "", errors.New("application context unavailable")
	}
	return wailsruntime.OpenFileDialog(a.ctx, wailsruntime.OpenDialogOptions{
		Filters: zipDialogFilters("", ""),
	})
}

// PickFolder opens a native directory picker for extracted WhatsApp chat folders.
func (a *App) PickFolder() (string, error) {
	if a.ctx == nil {
		return "", errors.New("application context unavailable")
	}
	return wailsruntime.OpenDirectoryDialog(a.ctx, wailsruntime.OpenDialogOptions{})
}

// PickAndImportZip picks a .zip file and imports it directly in Go so raw OS path
// bytes (e.g. invalid UTF-8 on Linux) never round-trip through JSON.
func (a *App) PickAndImportZip(zipFilterLabel, allFilesFilterLabel string) (*models.ImportSummary, error) {
	if a.ctx == nil {
		return nil, errors.New("application context unavailable")
	}
	picked, err := wailsruntime.OpenFileDialog(a.ctx, wailsruntime.OpenDialogOptions{
		Filters: zipDialogFilters(zipFilterLabel, allFilesFilterLabel),
	})
	if err != nil {
		return nil, err
	}
	if picked == "" {
		return nil, nil
	}
	if err := validatePickedPath(picked, true); err != nil {
		return nil, err
	}
	a.emitProgress(models.ImportProgress{Stage: "preparing"})
	summary, err := a.ImportZip(picked)
	if err != nil {
		return nil, err
	}
	return &summary, nil
}

// PickAndImportFolder picks a folder and imports it directly in Go so raw OS path
// bytes never round-trip through JSON.
func (a *App) PickAndImportFolder(copyMedia bool) (*models.ImportSummary, error) {
	if a.ctx == nil {
		return nil, errors.New("application context unavailable")
	}
	picked, err := wailsruntime.OpenDirectoryDialog(a.ctx, wailsruntime.OpenDialogOptions{})
	if err != nil {
		return nil, err
	}
	if picked == "" {
		return nil, nil
	}
	if err := validatePickedPath(picked, false); err != nil {
		return nil, err
	}
	a.emitProgress(models.ImportProgress{Stage: "preparing"})
	summary, err := a.ImportFolder(picked, copyMedia)
	if err != nil {
		return nil, err
	}
	return &summary, nil
}

// ImportZip extracts and indexes a WhatsApp .zip archive into managed app storage.
func (a *App) ImportZip(path string) (models.ImportSummary, error) {
	if !isZipPath(path) {
		return models.ImportSummary{}, errors.New(errCodeNotZip)
	}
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
