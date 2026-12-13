package main

import (
	"errors"
	"fmt"
	"os"
	"os/exec"
	"runtime"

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
	return targetPath, nil
}

func launchSystemFile(targetPath string) error {
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "windows":
		cmd = exec.Command("rundll32", "url.dll,FileProtocolHandler", targetPath)
	case "darwin":
		cmd = exec.Command("open", targetPath)
	default:
		cmd = exec.Command("xdg-open", targetPath)
	}
	return cmd.Start()
}
