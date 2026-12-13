package main

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/mkkurisu/NekoParse/core/db"
)

func TestResolveExternalMediaPath(t *testing.T) {
	tmp := t.TempDir()
	mediaDir := filepath.Join(tmp, "chat-media")
	subDir := filepath.Join(mediaDir, "subdir")
	if err := os.MkdirAll(subDir, 0o755); err != nil {
		t.Fatal(err)
	}
	validFile := filepath.Join(mediaDir, "VID-001.mp4")
	if err := os.WriteFile(validFile, []byte("mp4"), 0o644); err != nil {
		t.Fatal(err)
	}
	outsideFile := filepath.Join(tmp, "secret.txt")
	if err := os.WriteFile(outsideFile, []byte("secret"), 0o644); err != nil {
		t.Fatal(err)
	}

	d, err := db.Open(filepath.Join(tmp, "ext.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()

	bw, err := d.BeginBulkImport("chat-ext", "Ext Chat", mediaDir, 1700000000000)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := bw.Finish(); err != nil {
		t.Fatal(err)
	}

	got, err := resolveExternalMediaPath(d, "chat-ext", "VID-001.mp4")
	if err != nil || got != validFile {
		t.Fatalf("expected %q, got %q err=%v", validFile, got, err)
	}

	badNames := []string{
		"",
		"../secret.txt",
		`..\secret.txt`,
		"subdir",
		"subdir/file.mp4",
		"missing.mp4",
	}
	for _, name := range badNames {
		if _, err := resolveExternalMediaPath(d, "chat-ext", name); err == nil {
			t.Errorf("expected error for %q", name)
		}
	}
}
