package main

import (
	"errors"
	"fmt"
	"os"

	"github.com/mkkurisu/NekoParse/core/db"
	"github.com/mkkurisu/NekoParse/core/media"
)

// OpenMediaExternal opens a verified chat media file in the host OS default application.
func (a *App) OpenMediaExternal(chatID, filename string) error {
	database, err := a.requireDB()
	if err != nil {
		return err
	}
	targetPath, err := resolveExternalMediaPath(database, chatID, filename)
	if err != nil {
		return err
	}
	return launchSystemFile(targetPath)
}

func resolveExternalMediaPath(database *db.Database, chatID, filename string) (string, error) {
	if database == nil {
		return "", errors.New("database is not initialized")
	}
	if chatID == "" || filename == "" {
		return "", errors.New("invalid media reference")
	}
	root, err := database.GetMediaRoot(chatID)
	if err != nil {
		return "", err
	}
	targetPath, ok := media.ResolveSafeFile(root, filename)
	if !ok {
		return "", errors.New("invalid media path")
	}
	st, err := os.Stat(targetPath)
	if err != nil {
		return "", fmt.Errorf("media file unavailable: %w", err)
	}
	if st.IsDir() {
		return "", errors.New("media path points to a directory")
	}
	if st.Size() == 0 {
		return "", errEmptyMediaFile
	}
	return targetPath, nil
}
