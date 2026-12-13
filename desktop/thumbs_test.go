package main

import (
	"bytes"
	"encoding/base64"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestThumbCacheAndRoute(t *testing.T) {
	thumbsDir := filepath.Join(t.TempDir(), "thumbs")
	tc := NewThumbCache(thumbsDir, stubRootResolver{roots: map[string]string{}})
	tc.ffmpegPath = ""

	ms, err := NewMediaServer(stubRootResolver{roots: map[string]string{}}, tc, nil)
	if err != nil {
		t.Fatalf("NewMediaServer: %v", err)
	}
	defer ms.Close()

	jpegPayload := []byte{0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 'J', 'F', 'I', 'F', 0x00, 0xFF, 0xD9}
	b64 := "data:image/jpeg;base64," + base64.StdEncoding.EncodeToString(jpegPayload)
	if err := tc.Save("chat1", "VID-001.mp4", b64); err != nil {
		t.Fatalf("Save valid jpeg: %v", err)
	}

	client := &http.Client{}
	thumbBase := strings.Replace(ms.Origin(), "/m/", "/t/", 1)

	// 1. Saved thumbnail serves 200 image/jpeg with immutable cache header.
	resp, err := client.Get(thumbBase + "/chat1/VID-001.mp4")
	if err != nil {
		t.Fatalf("GET saved thumb: %v", err)
	}
	got, _ := io.ReadAll(resp.Body)
	resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.StatusCode)
	}
	if ct := resp.Header.Get("Content-Type"); ct != "image/jpeg" {
		t.Fatalf("expected image/jpeg, got %q", ct)
	}
	if cc := resp.Header.Get("Cache-Control"); !strings.Contains(cc, "immutable") {
		t.Fatalf("expected immutable Cache-Control, got %q", cc)
	}
	if !bytes.Equal(got, jpegPayload) {
		t.Fatalf("unexpected thumb bytes: %x", got)
	}

	// 2. Uncached file without ffmpeg returns 404.
	resp, err = client.Get(thumbBase + "/chat1/VID-MISSING.mp4")
	if err != nil {
		t.Fatalf("GET missing thumb: %v", err)
	}
	resp.Body.Close()
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("expected 404 for missing thumb, got %d", resp.StatusCode)
	}

	// 3. Invalid token must return 404.
	badTokenURL := strings.Replace(thumbBase, ms.token, strings.Repeat("0", len(ms.token)), 1) + "/chat1/VID-001.mp4"
	resp, err = client.Get(badTokenURL)
	if err != nil {
		t.Fatalf("GET bad token: %v", err)
	}
	resp.Body.Close()
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("expected 404 on invalid token, got %d", resp.StatusCode)
	}

	// 4. Path traversal must be rejected on Save and HTTP route.
	if err := tc.Save("../escape", "VID-001.mp4", b64); err == nil {
		t.Fatal("expected error for traversal chatID")
	}
	if err := tc.Save("chat1", "../VID-001.mp4", b64); err == nil {
		t.Fatal("expected error for traversal filename")
	}
	resp, err = client.Get(thumbBase + "/chat1/..%2Fsecret.mp4")
	if err != nil {
		t.Fatalf("GET traversal: %v", err)
	}
	resp.Body.Close()
	if resp.StatusCode == http.StatusOK {
		t.Fatalf("expected non-200 on traversal route, got %d", resp.StatusCode)
	}

	// 5. Oversized or non-JPEG payloads must be rejected.
	tooLarge := base64.StdEncoding.EncodeToString(append([]byte{0xFF, 0xD8}, make([]byte, maxThumbBytes+10)...))
	if err := tc.Save("chat1", "BIG.mp4", tooLarge); err == nil {
		t.Fatal("expected error for oversized payload")
	}
	if err := tc.Save("chat1", "BAD.mp4", base64.StdEncoding.EncodeToString([]byte("PNG12345"))); err == nil {
		t.Fatal("expected error for non-JPEG payload")
	}

	// 6. DeleteChat removes the chat's thumbnail directory.
	if err := tc.DeleteChat("chat1"); err != nil {
		t.Fatalf("DeleteChat: %v", err)
	}
	if _, err := os.Stat(filepath.Join(thumbsDir, "chat1")); !os.IsNotExist(err) {
		t.Fatalf("expected chat1 thumb dir removed, err=%v", err)
	}
}
