package importer

import (
	"bytes"
	"context"
	"encoding/binary"
	"os"
	"path/filepath"
	"testing"

	"github.com/mkkurisu/NekoParse/core/db"
	"github.com/mkkurisu/NekoParse/core/models"
)

func mp4Box(typ string, payload []byte) []byte {
	out := make([]byte, 8+len(payload))
	binary.BigEndian.PutUint32(out[0:4], uint32(len(out)))
	copy(out[4:8], typ)
	copy(out[8:], payload)
	return out
}

func makeSyntheticMP4(timescale uint32, duration uint64, v1 bool, withAudio bool) []byte {
	var mvhdPayload []byte
	if v1 {
		mvhdPayload = make([]byte, 32)
		mvhdPayload[0] = 1
		binary.BigEndian.PutUint32(mvhdPayload[20:24], timescale)
		binary.BigEndian.PutUint64(mvhdPayload[24:32], duration)
	} else {
		mvhdPayload = make([]byte, 20)
		binary.BigEndian.PutUint32(mvhdPayload[12:16], timescale)
		binary.BigEndian.PutUint32(mvhdPayload[16:20], uint32(duration))
	}

	var moovInner bytes.Buffer
	moovInner.Write(mp4Box("mvhd", mvhdPayload))

	vhdlr := make([]byte, 12)
	copy(vhdlr[8:12], "vide")
	moovInner.Write(mp4Box("trak", mp4Box("mdia", mp4Box("hdlr", vhdlr))))

	if withAudio {
		ahdlr := make([]byte, 12)
		copy(ahdlr[8:12], "soun")
		moovInner.Write(mp4Box("trak", mp4Box("mdia", mp4Box("hdlr", ahdlr))))
	}

	var out bytes.Buffer
	out.Write(mp4Box("ftyp", []byte("isom\x00\x00\x02\x00isom")))
	out.Write(mp4Box("mdat", make([]byte, 64)))
	out.Write(mp4Box("moov", moovInner.Bytes()))
	return out.Bytes()
}

func TestInspectMP4AndClassify(t *testing.T) {
	tmp := t.TempDir()

	shortSilent := makeSyntheticMP4(1000, 3000, false, false) // 3.0s silent
	midSilent := makeSyntheticMP4(1000, 5500, true, false)    // 5.5s silent v1
	shortAudio := makeSyntheticMP4(1000, 4000, false, true)  // 4.0s with audio
	longSilent := makeSyntheticMP4(1000, 10000, false, false) // 10.0s silent
	corrupt := []byte("not an mp4 file at all")

	files := map[string][]byte{
		"VID-short-silent.mp4": shortSilent,
		"VID-mid-silent.mp4":   midSilent,
		"VID-short-audio.mp4":  shortAudio,
		"VID-long-silent.mp4":  longSilent,
		"VID-corrupt.mp4":      corrupt,
	}
	for name, data := range files {
		if err := os.WriteFile(filepath.Join(tmp, name), data, 0o644); err != nil {
			t.Fatal(err)
		}
	}

	m := InspectMP4(bytes.NewReader(shortSilent), int64(len(shortSilent)))
	if !m.Valid || m.HasAudio || m.DurationSec != 3.0 {
		t.Fatalf("unexpected shortSilent meta: %+v", m)
	}
	ma := InspectMP4(bytes.NewReader(shortAudio), int64(len(shortAudio)))
	if !ma.Valid || !ma.HasAudio || ma.DurationSec != 4.0 {
		t.Fatalf("unexpected shortAudio meta: %+v", ma)
	}

	cases := []struct {
		name string
		want models.MediaType
	}{
		{"VID-short-silent.mp4", models.MediaGif},
		{"VID-mid-silent.mp4", models.MediaGif},
		{"VID-short-audio.mp4", models.MediaGif},
		{"VID-long-silent.mp4", models.MediaVideo},
		{"VID-corrupt.mp4", models.MediaVideo},
		{"missing.mp4", models.MediaVideo},
	}
	for _, tc := range cases {
		got := ClassifyMediaFile(tmp, tc.name, models.MediaVideo)
		if got != tc.want {
			t.Errorf("%s: got %s, want %s", tc.name, got, tc.want)
		}
	}
}

func TestBackfillChatGIFsPromotesExistingVideoRecords(t *testing.T) {
	tmp := t.TempDir()
	chatDir := filepath.Join(tmp, "chat")
	if err := os.MkdirAll(chatDir, 0o755); err != nil {
		t.Fatal(err)
	}

	if err := os.WriteFile(filepath.Join(chatDir, "VID-gif.mp4"), makeSyntheticMP4(1000, 2500, false, false), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(chatDir, "VID-real.mp4"), makeSyntheticMP4(1000, 12000, false, true), 0o644); err != nil {
		t.Fatal(err)
	}

	d, err := db.Open(filepath.Join(tmp, "backfill.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()

	// Seed already-imported rows as 'video' directly via BeginBulkImport to simulate pre-1.6 DB.
	bw, err := d.BeginBulkImport("legacy-chat", "Legacy", chatDir, 1700000000000)
	if err != nil {
		t.Fatal(err)
	}
	_ = bw.WriteMessage(models.ParsedMessage{
		TimestampMs: 1000, DateKey: "2026-06-06", Sender: "Alice", HasSender: true,
		HasMedia: true, MediaFilename: "VID-gif.mp4", MediaType: models.MediaVideo,
	})
	_ = bw.WriteMessage(models.ParsedMessage{
		TimestampMs: 2000, DateKey: "2026-06-06", Sender: "Bob", HasSender: true,
		HasMedia: true, MediaFilename: "VID-real.mp4", MediaType: models.MediaVideo,
	})
	if _, err := bw.Finish(); err != nil {
		t.Fatal(err)
	}

	promoted, err := BackfillChatGIFs(d, "legacy-chat")
	if err != nil || promoted != 1 {
		t.Fatalf("BackfillChatGIFs promoted=%d err=%v", promoted, err)
	}

	gifCat := models.MediaGif
	gifs, err := d.ListMediaGallery("legacy-chat", &gifCat, 0, 48, 0)
	if err != nil || gifs.Total != 1 || *gifs.Items[0].MediaFilename != "VID-gif.mp4" {
		t.Fatalf("expected VID-gif.mp4 in gif gallery, got %+v err=%v", gifs, err)
	}
	vidCat := models.MediaVideo
	vids, err := d.ListMediaGallery("legacy-chat", &vidCat, 0, 48, 0)
	if err != nil || vids.Total != 1 || *vids.Items[0].MediaFilename != "VID-real.mp4" {
		t.Fatalf("expected VID-real.mp4 in video gallery, got %+v err=%v", vids, err)
	}

	// Verify fresh import pipeline also classifies MP4 GIF on import.
	if err := os.WriteFile(filepath.Join(chatDir, "_chat.txt"), []byte("6.06.2026 10:00 - Alice: VID-gif.mp4 (file attached)\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	sum, err := ImportFolder(context.Background(), d, filepath.Join(tmp, "managed"), chatDir, false, nil)
	if err != nil {
		t.Fatal(err)
	}
	importedGifs, err := d.ListMediaGallery(sum.Chat.ID, &gifCat, 0, 48, 0)
	if err != nil || importedGifs.Total != 1 {
		t.Fatalf("fresh import GIF count expected 1, got %d err=%v", importedGifs.Total, err)
	}
}
