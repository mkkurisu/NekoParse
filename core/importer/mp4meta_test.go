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

func makeSyntheticMP4(timescale uint32, duration uint64, v1, withAudio bool, videoCodec string) []byte {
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
	if videoCodec == "" {
		videoCodec = "avc1"
	}
	stsdPayload := make([]byte, 8)
	binary.BigEndian.PutUint32(stsdPayload[4:8], 1)
	stsdPayload = append(stsdPayload, mp4Box(videoCodec, make([]byte, 16))...)
	minf := mp4Box("minf", mp4Box("stbl", mp4Box("stsd", stsdPayload)))
	moovInner.Write(mp4Box("trak", mp4Box("mdia", append(mp4Box("hdlr", vhdlr), minf...))))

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

func TestInspectMP4AndClassifyStrict(t *testing.T) {
	tmp := t.TempDir()

	shortSilent := makeSyntheticMP4(1000, 3000, false, false, "avc1")
	midSilent := makeSyntheticMP4(1000, 9500, true, false, "avc1")
	shortAudio := makeSyntheticMP4(1000, 4000, false, true, "avc1")
	shortHEVC := makeSyntheticMP4(1000, 3000, false, false, "hvc1")
	shortHEV1 := makeSyntheticMP4(1000, 2500, false, false, "hev1")
	longSilent := makeSyntheticMP4(1000, 11000, false, false, "avc1")
	corrupt := []byte("not an mp4 file at all")

	files := map[string][]byte{
		"VID-short-silent.mp4": shortSilent,
		"VID-mid-silent.mp4":   midSilent,
		"VID-short-audio.mp4":  shortAudio,
		"VID-short-hevc.mp4":   shortHEVC,
		"VID-short-hev1.mp4":   shortHEV1,
		"VID-long-silent.mp4":  longSilent,
		"VID-corrupt.mp4":      corrupt,
		"GIF-clip.mp4":         shortAudio,
		"anim.gif":             []byte("GIF89a"),
	}
	for name, data := range files {
		if err := os.WriteFile(filepath.Join(tmp, name), data, 0o644); err != nil {
			t.Fatal(err)
		}
	}

	m := InspectMP4(bytes.NewReader(shortSilent), int64(len(shortSilent)))
	if !m.Valid || m.HasAudio || m.IsHEVC || m.DurationSec != 3.0 {
		t.Fatalf("unexpected shortSilent meta: %+v", m)
	}
	ma := InspectMP4(bytes.NewReader(shortAudio), int64(len(shortAudio)))
	if !ma.Valid || !ma.HasAudio || ma.DurationSec != 4.0 {
		t.Fatalf("unexpected shortAudio meta: %+v", ma)
	}
	mh := InspectMP4(bytes.NewReader(shortHEVC), int64(len(shortHEVC)))
	if !mh.Valid || !mh.IsHEVC || mh.HasAudio {
		t.Fatalf("unexpected shortHEVC meta: %+v", mh)
	}

	cases := []struct {
		name string
		want models.MediaType
	}{
		{"VID-short-silent.mp4", models.MediaGif},
		{"VID-mid-silent.mp4", models.MediaGif},
		{"VID-short-audio.mp4", models.MediaVideo},
		{"VID-short-hevc.mp4", models.MediaVideo},
		{"VID-short-hev1.mp4", models.MediaVideo},
		{"VID-long-silent.mp4", models.MediaVideo},
		{"VID-corrupt.mp4", models.MediaVideo},
		{"missing.mp4", models.MediaVideo},
		{"GIF-clip.mp4", models.MediaGif},
		{"anim.gif", models.MediaGif},
	}
	for _, tc := range cases {
		if got := ClassifyMediaFile(tmp, tc.name, models.MediaVideo); got != tc.want {
			t.Errorf("%s: got %s, want %s", tc.name, got, tc.want)
		}
	}
}

func TestBackfillReclassifiesVersionedOneTimePass(t *testing.T) {
	tmp := t.TempDir()
	chatDir := filepath.Join(tmp, "chat")
	if err := os.MkdirAll(chatDir, 0o755); err != nil {
		t.Fatal(err)
	}

	_ = os.WriteFile(filepath.Join(chatDir, "VID-gif.mp4"), makeSyntheticMP4(1000, 2500, false, false, "avc1"), 0o644)
	_ = os.WriteFile(filepath.Join(chatDir, "VID-audio.mp4"), makeSyntheticMP4(1000, 3000, false, true, "avc1"), 0o644)
	_ = os.WriteFile(filepath.Join(chatDir, "VID-hevc.mp4"), makeSyntheticMP4(1000, 3000, false, false, "hvc1"), 0o644)

	d, err := db.Open(filepath.Join(tmp, "backfill.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer d.Close()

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
		HasMedia: true, MediaFilename: "VID-audio.mp4", MediaType: models.MediaGif,
	})
	_ = bw.WriteMessage(models.ParsedMessage{
		TimestampMs: 3000, DateKey: "2026-06-06", Sender: "Bob", HasSender: true,
		HasMedia: true, MediaFilename: "VID-hevc.mp4", MediaType: models.MediaGif,
	})
	if _, err := bw.Finish(); err != nil {
		t.Fatal(err)
	}

	updated, err := BackfillChatGIFs(d, "legacy-chat")
	if err != nil || updated != 3 {
		t.Fatalf("BackfillChatGIFs updated=%d err=%v", updated, err)
	}

	// Second call must be a no-op (versioned one-time pass).
	again, err := BackfillChatGIFs(d, "legacy-chat")
	if err != nil || again != 0 {
		t.Fatalf("second BackfillChatGIFs expected 0, got %d err=%v", again, err)
	}

	gifCat, vidCat := models.MediaGif, models.MediaVideo
	gifs, err := d.ListMediaGallery("legacy-chat", &gifCat, 0, 48, 0)
	if err != nil || gifs.Total != 1 || *gifs.Items[0].MediaFilename != "VID-gif.mp4" {
		t.Fatalf("expected only VID-gif.mp4 in gif gallery, got %+v err=%v", gifs, err)
	}
	vids, err := d.ListMediaGallery("legacy-chat", &vidCat, 0, 48, 0)
	if err != nil || vids.Total != 2 {
		t.Fatalf("expected 2 videos (audio + hevc), got %+v err=%v", vids, err)
	}

	// Verify fresh import pipeline respects strict classifier.
	txt := "6.06.2026 10:00 - Alice: VID-gif.mp4 (file attached)\n" +
		"6.06.2026 10:01 - Bob: VID-audio.mp4 (file attached)\n"
	if err := os.WriteFile(filepath.Join(chatDir, "_chat.txt"), []byte(txt), 0o644); err != nil {
		t.Fatal(err)
	}
	sum, err := ImportFolder(context.Background(), d, filepath.Join(tmp, "managed"), chatDir, false, nil)
	if err != nil {
		t.Fatal(err)
	}
	importedGifs, _ := d.ListMediaGallery(sum.Chat.ID, &gifCat, 0, 48, 0)
	importedVids, _ := d.ListMediaGallery(sum.Chat.ID, &vidCat, 0, 48, 0)
	if importedGifs.Total != 1 || importedVids.Total != 1 {
		t.Fatalf("fresh import expected 1 gif & 1 video, got gif=%d vid=%d", importedGifs.Total, importedVids.Total)
	}
}
