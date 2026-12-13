package db

import (
	"path/filepath"
	"testing"

	"github.com/mkkurisu/NekoParse/core/models"
)

func TestListMediaGallerySenderFilterAndBackfill(t *testing.T) {
	tmp := t.TempDir()
	d, err := Open(filepath.Join(tmp, "gallery.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()

	seedTestChat(t, d, "chat-1", tmp)
	parts, err := d.ListParticipants("chat-1")
	if err != nil || len(parts) != 2 {
		t.Fatalf("ListParticipants: len=%d err=%v", len(parts), err)
	}

	byName := make(map[string]int64, len(parts))
	for _, p := range parts {
		byName[p.Name] = p.ID
	}
	ayseID := byName["Ayşe"]
	mehmetID := byName["Mehmet"]
	if ayseID == 0 || mehmetID == 0 {
		t.Fatalf("missing participant IDs: %+v", byName)
	}

	// All media across all senders: 7 media messages (1 text-only message excluded)
	allPage, err := d.ListMediaGallery("chat-1", nil, 0, 48, 0)
	if err != nil || allPage.Total != 7 || len(allPage.Items) != 7 {
		t.Fatalf("all media expected 7, got total=%d len=%d err=%v", allPage.Total, len(allPage.Items), err)
	}

	// Sender-filtered all media
	ayseAll, err := d.ListMediaGallery("chat-1", nil, ayseID, 48, 0)
	if err != nil || ayseAll.Total != 3 {
		t.Fatalf("Ayşe total media expected 3, got %d err=%v", ayseAll.Total, err)
	}
	mehmetAll, err := d.ListMediaGallery("chat-1", nil, mehmetID, 48, 0)
	if err != nil || mehmetAll.Total != 4 {
		t.Fatalf("Mehmet total media expected 4, got %d err=%v", mehmetAll.Total, err)
	}

	// Category + sender filter
	imgCat := models.MediaImage
	ayseImgs, err := d.ListMediaGallery("chat-1", &imgCat, ayseID, 48, 0)
	if err != nil || ayseImgs.Total != 0 {
		t.Fatalf("Ayşe images expected 0, got %d err=%v", ayseImgs.Total, err)
	}
	mehmetImgs, err := d.ListMediaGallery("chat-1", &imgCat, mehmetID, 48, 0)
	if err != nil || mehmetImgs.Total != 1 || mehmetImgs.Items[0].SenderName == nil || *mehmetImgs.Items[0].SenderName != "Mehmet" {
		t.Fatalf("Mehmet images unexpected: %+v err=%v", mehmetImgs, err)
	}

	// Sticker filtered by sender returns 1 for each sender
	stkCat := models.MediaSticker
	ayseStk, err := d.ListMediaGallery("chat-1", &stkCat, ayseID, 48, 0)
	if err != nil || ayseStk.Total != 1 {
		t.Fatalf("Ayşe stickers expected 1, got %d err=%v", ayseStk.Total, err)
	}

	// Backfill helpers: VID-1.mp4 starts as video and promotes to gif
	mp4s, err := d.ListChatVideoMP4Filenames("chat-1")
	if err != nil || len(mp4s) != 1 || mp4s[0] != "VID-1.mp4" {
		t.Fatalf("ListChatVideoMP4Filenames got %v err=%v", mp4s, err)
	}
	updated, err := d.PromoteMediaFilesToGIF("chat-1", mp4s)
	if err != nil || updated != 1 {
		t.Fatalf("PromoteMediaFilesToGIF updated=%d err=%v", updated, err)
	}
	gifCat := models.MediaGif
	gifs, err := d.ListMediaGallery("chat-1", &gifCat, 0, 48, 0)
	if err != nil || gifs.Total != 2 {
		t.Fatalf("expected 2 gifs after promotion, got %d err=%v", gifs.Total, err)
	}
}
