package main

import (
	"errors"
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
	turkishPDF := filepath.Join(mediaDir, "2026-2027 Güz Yarıyılı Yarıyıl İçi Sınav Programı.pdf")
	if err := os.WriteFile(turkishPDF, []byte("%PDF-1.4-tr"), 0o644); err != nil {
		t.Fatal(err)
	}
	nfcPDF := filepath.Join(mediaDir, "2025-2026 Bahar Yarıyılı Bütünleme Sınav Programı.pdf")
	if err := os.WriteFile(nfcPDF, []byte("%PDF-1.4-nfc"), 0o644); err != nil {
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

	gotTR, err := resolveExternalMediaPath(d, "chat-ext", "2026-2027 Güz Yarıyılı Yarıyıl İçi Sınav Programı.pdf")
	if err != nil || gotTR != turkishPDF {
		t.Fatalf("expected %q, got %q err=%v", turkishPDF, gotTR, err)
	}

	nfdName := "2025-2026 Bahar Yarıyılı Bu\u0308tu\u0308nleme Sınav Programı.pdf"
	for _, variant := range []string{nfdName, "\u200e" + nfdName} {
		gotNFD, err := resolveExternalMediaPath(d, "chat-ext", variant)
		if err != nil || gotNFD != nfcPDF {
			t.Fatalf("expected %q for %q, got %q err=%v", nfcPDF, variant, gotNFD, err)
		}
	}

	badNames := []string{
		"",
		"../secret.txt",
		`..\secret.txt`,
		".\u200e./secret.txt",
		"subdir",
		"subdir/file.mp4",
		"missing.mp4",
	}
	for _, name := range badNames {
		if _, err := resolveExternalMediaPath(d, "chat-ext", name); err == nil {
			t.Errorf("expected error for %q", name)
		}
	}

	emptyFile := filepath.Join(mediaDir, "EMPTY.mp4")
	if err := os.WriteFile(emptyFile, nil, 0o644); err != nil {
		t.Fatal(err)
	}
	if _, err := resolveExternalMediaPath(d, "chat-ext", "EMPTY.mp4"); !errors.Is(err, errEmptyMediaFile) {
		t.Fatalf("expected errEmptyMediaFile for 0-byte file, got %v", err)
	}
}
