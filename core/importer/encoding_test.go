package importer

import (
	"archive/zip"
	"bytes"
	"context"
	"path/filepath"
	"testing"

	"github.com/mkkurisu/NekoParse/core/db"
	"golang.org/x/text/encoding/charmap"
)

func TestDecodeZipEntryName(t *testing.T) {
	t.Run("valid UTF-8 kept as-is", func(t *testing.T) {
		zf := &zip.File{FileHeader: zip.FileHeader{Name: "Fotoğraf_ğüşiöç.jpg", NonUTF8: false}}
		if got := decodeZipEntryName(zf); got != zf.Name {
			t.Fatalf("got %q, want %q", got, zf.Name)
		}
	})

	t.Run("Windows-1254 Turkish filename", func(t *testing.T) {
		want := "ğüşiöçĞÜŞİÖÇ.jpg"
		enc, err := charmap.Windows1254.NewEncoder().String(want)
		if err != nil {
			t.Fatal(err)
		}
		zf := &zip.File{FileHeader: zip.FileHeader{Name: enc, NonUTF8: true}}
		if got := decodeZipEntryName(zf); got != want {
			t.Fatalf("got %q, want %q", got, want)
		}
	})

	t.Run("CodePage857 Turkish DOS filename", func(t *testing.T) {
		// Bytes 0x8D (ı), 0xA7 (ğ), 0x87 (ç) produce clean Turkish letters in CP857;
		// 0x8D is unassigned in Windows-1254.
		raw := string([]byte{0x8D, 0xA7, 0x87, '.', 'j', 'p', 'g'})
		zf := &zip.File{FileHeader: zip.FileHeader{Name: raw, NonUTF8: true}}
		got := decodeZipEntryName(zf)
		want := decodeCodePage857([]byte(raw))
		if got != want {
			t.Fatalf("got %q, want %q", got, want)
		}
		if got != "ığç.jpg" {
			t.Fatalf("expected ığç.jpg, got %q", got)
		}
	})

	t.Run("CodePage437 fallback", func(t *testing.T) {
		// 0x81 + 0xE7 is defined cleanly in CP857/CP437 (0x81 is unassigned in Win1254).
		raw := string([]byte{'a', 0x81, 0xE7, '.', 't', 'x', 't'})
		zf := &zip.File{FileHeader: zip.FileHeader{Name: raw, NonUTF8: true}}
		got := decodeZipEntryName(zf)
		if got == raw {
			t.Fatalf("expected non-UTF8 bytes to be decoded, got raw %q", got)
		}
		if bytes.ContainsRune([]byte(got), '\uFFFD') {
			t.Fatalf("decoded name contains replacement char: %q", got)
		}
	})
}

func TestDeriveTitleBidiAndReplacement(t *testing.T) {
	cases := []struct {
		src, txt, want string
	}{
		{"\u200eHAFIZ ile WhatsApp Sohbeti.zip", "_chat.txt", "HAFIZ"},
		{"\ufffdHAFIZ ile WhatsApp Sohbeti.zip", "_chat.txt", "HAFIZ"},
		{"\x80HAFIZ ile WhatsApp Sohbeti.zip", "_chat.txt", "HAFIZ"},
		{"\ufeff\u200fHAFIZ\ufffd ile WhatsApp Sohbeti.zip", "_chat.txt", "HAFIZ"},
	}
	for _, tc := range cases {
		if got := deriveTitle(tc.src, tc.txt); got != tc.want {
			t.Errorf("deriveTitle(%q, %q) = %q, want %q", tc.src, tc.txt, got, tc.want)
		}
	}
}

func TestImportZipReaderNonUTF8AndBidiMediaMatching(t *testing.T) {
	tmp := t.TempDir()
	managedDir := filepath.Join(tmp, "managed")
	d, err := db.Open(filepath.Join(tmp, "enc.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()

	mediaNameUTF8 := "IMG-ğüşiöç.jpg"
	mediaNameWin1254, err := charmap.Windows1254.NewEncoder().String(mediaNameUTF8)
	if err != nil {
		t.Fatal(err)
	}

	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)

	txtEntry, err := zw.Create("_chat.txt")
	if err != nil {
		t.Fatal(err)
	}
	txtBody := "15.06.2026 12:00 - Ali: \u200e\ufffd" + mediaNameUTF8 + " (dosya ekli)\n"
	if _, err := txtEntry.Write([]byte(txtBody)); err != nil {
		t.Fatal(err)
	}

	w, err := zw.CreateHeader(&zip.FileHeader{
		Name:    mediaNameWin1254,
		NonUTF8: true,
		Method:  zip.Deflate,
	})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := w.Write([]byte("fakejpeg")); err != nil {
		t.Fatal(err)
	}
	if err := zw.Close(); err != nil {
		t.Fatal(err)
	}

	zipBytes := buf.Bytes()
	sum, err := ImportZipReader(
		context.Background(),
		d,
		managedDir,
		bytes.NewReader(zipBytes),
		int64(len(zipBytes)),
		"\ufffdHAFIZ ile WhatsApp Sohbeti.zip",
		nil,
	)
	if err != nil {
		t.Fatalf("ImportZipReader: %v", err)
	}
	if sum.Chat.Title != "HAFIZ" {
		t.Fatalf("title = %q, want HAFIZ", sum.Chat.Title)
	}
	if sum.MediaBoundCount != 1 {
		t.Fatalf("MediaBoundCount = %d, want 1", sum.MediaBoundCount)
	}
}
