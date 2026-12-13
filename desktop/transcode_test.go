package main

import (
	"bytes"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestTranscodeCacheAndRoute(t *testing.T) {
	txDir := filepath.Join(t.TempDir(), "transcode")
	tc := NewTranscodeCache(txDir, stubRootResolver{roots: map[string]string{}})
	tc.ffmpegPath = ""

	ms, err := NewMediaServer(stubRootResolver{roots: map[string]string{}}, nil, tc)
	if err != nil {
		t.Fatalf("NewMediaServer: %v", err)
	}
	defer ms.Close()

	client := &http.Client{}
	txBase := strings.Replace(ms.Origin(), "/m/", "/v/", 1)

	// 1. Returns 404 immediately when system ffmpeg is unavailable.
	resp, err := client.Get(txBase + "/chat1/VID-HEVC.mp4")
	if err != nil {
		t.Fatalf("GET without ffmpeg: %v", err)
	}
	resp.Body.Close()
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("expected 404 when ffmpeg unavailable, got %d", resp.StatusCode)
	}

	// 2. Rejects invalid token with 404.
	badTokenURL := strings.Replace(txBase, ms.token, strings.Repeat("0", len(ms.token)), 1) + "/chat1/VID-HEVC.mp4"
	resp, err = client.Get(badTokenURL)
	if err != nil {
		t.Fatalf("GET bad token: %v", err)
	}
	resp.Body.Close()
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("expected 404 on bad token, got %d", resp.StatusCode)
	}

	// 3. Rejects path traversal.
	resp, err = client.Get(txBase + "/chat1/..%2Fsecret.mp4")
	if err != nil {
		t.Fatalf("GET traversal: %v", err)
	}
	resp.Body.Close()
	if resp.StatusCode == http.StatusOK {
		t.Fatalf("expected non-200 on traversal, got %d", resp.StatusCode)
	}

	// 4. Serves cached transcoded MP4 with HTTP Range support when ffmpeg is marked available.
	tc.ffmpegPath = "ffmpeg"
	cachedFile := filepath.Join(txDir, "chat1", "VID-HEVC.mp4.mp4")
	if err := os.MkdirAll(filepath.Dir(cachedFile), 0o755); err != nil {
		t.Fatal(err)
	}
	payload := []byte("ftypmp420123456789")
	if err := os.WriteFile(cachedFile, payload, 0o644); err != nil {
		t.Fatal(err)
	}

	req, _ := http.NewRequest(http.MethodGet, txBase+"/chat1/VID-HEVC.mp4", nil)
	req.Header.Set("Range", "bytes=0-3")
	resp, err = client.Do(req)
	if err != nil {
		t.Fatalf("GET cached range: %v", err)
	}
	part, _ := io.ReadAll(resp.Body)
	resp.Body.Close()
	if resp.StatusCode != http.StatusPartialContent || !bytes.Equal(part, []byte("ftyp")) {
		t.Fatalf("expected 206 'ftyp', got status=%d part=%q", resp.StatusCode, string(part))
	}

	// 5. DeleteChat removes the chat's transcode cache directory.
	if err := tc.DeleteChat("chat1"); err != nil {
		t.Fatalf("DeleteChat: %v", err)
	}
	if _, err := os.Stat(filepath.Join(txDir, "chat1")); !os.IsNotExist(err) {
		t.Fatalf("expected chat1 transcode dir removed, err=%v", err)
	}
}
