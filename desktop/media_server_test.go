package main

import (
	"errors"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

type stubRootResolver struct {
	roots map[string]string
}

func (s stubRootResolver) GetMediaRoot(chatID string) (string, error) {
	p, ok := s.roots[chatID]
	if !ok {
		return "", errors.New("chat not found")
	}
	return p, nil
}

func TestMediaServerAuthAndRange(t *testing.T) {
	dir := t.TempDir()
	sampleName := "PTT-20260101-WA0001.opus"
	payload := []byte("OggS0123456789abcdef")
	if err := os.WriteFile(filepath.Join(dir, sampleName), payload, 0o644); err != nil {
		t.Fatalf("write sample: %v", err)
	}

	ms, err := NewMediaServer(stubRootResolver{roots: map[string]string{"chat1": dir}}, nil, nil)
	if err != nil {
		t.Fatalf("NewMediaServer: %v", err)
	}
	defer ms.Close()

	client := &http.Client{}

	// 1. Invalid token must return 404.
	badURL := strings.Replace(ms.Origin(), ms.token, strings.Repeat("0", len(ms.token)), 1) + "/chat1/" + sampleName
	resp, err := client.Get(badURL)
	if err != nil {
		t.Fatalf("get bad token: %v", err)
	}
	resp.Body.Close()
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("expected 404 on invalid token, got %d", resp.StatusCode)
	}

	// 2. Missing /m/<token> prefix must return 404.
	rawURL := "http://" + ms.addr + "/chat1/" + sampleName
	resp, err = client.Get(rawURL)
	if err != nil {
		t.Fatalf("get unprefixed: %v", err)
	}
	resp.Body.Close()
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("expected 404 on unprefixed path, got %d", resp.StatusCode)
	}

	// 3. Valid token full GET returns 200 and opus MIME.
	validURL := ms.Origin() + "/chat1/" + sampleName
	resp, err = client.Get(validURL)
	if err != nil {
		t.Fatalf("get valid: %v", err)
	}
	body, _ := io.ReadAll(resp.Body)
	resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.StatusCode)
	}
	if ct := resp.Header.Get("Content-Type"); !strings.Contains(ct, "audio/ogg") {
		t.Fatalf("expected opus audio/ogg MIME, got %q", ct)
	}
	if string(body) != string(payload) {
		t.Fatalf("unexpected body %q", string(body))
	}

	// 4. Range request returns 206 Partial Content.
	req, _ := http.NewRequest(http.MethodGet, validURL, nil)
	req.Header.Set("Range", "bytes=0-3")
	resp, err = client.Do(req)
	if err != nil {
		t.Fatalf("range request: %v", err)
	}
	part, _ := io.ReadAll(resp.Body)
	resp.Body.Close()
	if resp.StatusCode != http.StatusPartialContent {
		t.Fatalf("expected 206 Partial Content, got %d", resp.StatusCode)
	}
	if string(part) != "OggS" {
		t.Fatalf("expected range 'OggS', got %q", string(part))
	}

	// 5. OPTIONS preflight returns 204 with CORS headers.
	optReq, _ := http.NewRequest(http.MethodOptions, validURL, nil)
	resp, err = client.Do(optReq)
	if err != nil {
		t.Fatalf("options request: %v", err)
	}
	resp.Body.Close()
	if resp.StatusCode != http.StatusNoContent {
		t.Fatalf("expected 204 No Content, got %d", resp.StatusCode)
	}
	if resp.Header.Get("Access-Control-Allow-Origin") != "*" {
		t.Fatalf("missing CORS allow-origin header")
	}
}

func TestMediaServerZeroByteGuard(t *testing.T) {
	dir := t.TempDir()
	emptyName := "VID-EMPTY.mp4"
	if err := os.WriteFile(filepath.Join(dir, emptyName), nil, 0o644); err != nil {
		t.Fatalf("write empty file: %v", err)
	}

	resolver := stubRootResolver{roots: map[string]string{"chat1": dir}}
	thumbs := NewThumbCache(filepath.Join(t.TempDir(), "thumbs"), resolver)
	thumbs.ffmpegPath = "ffmpeg-should-not-run"
	transcoder := NewTranscodeCache(filepath.Join(t.TempDir(), "transcode"), resolver)
	transcoder.ffmpegPath = "ffmpeg-should-not-run"

	ms, err := NewMediaServer(resolver, thumbs, transcoder)
	if err != nil {
		t.Fatalf("NewMediaServer: %v", err)
	}
	defer ms.Close()

	client := &http.Client{}
	mediaURL := ms.Origin() + "/chat1/" + emptyName
	thumbURL := strings.Replace(ms.Origin(), "/m/", "/t/", 1) + "/chat1/" + emptyName
	txURL := strings.Replace(ms.Origin(), "/m/", "/v/", 1) + "/chat1/" + emptyName

	for _, tc := range []struct {
		method string
		url    string
	}{
		{http.MethodGet, mediaURL},
		{http.MethodHead, mediaURL},
		{http.MethodGet, thumbURL},
		{http.MethodGet, txURL},
	} {
		req, _ := http.NewRequest(tc.method, tc.url, nil)
		resp, err := client.Do(req)
		if err != nil {
			t.Fatalf("%s %s: %v", tc.method, tc.url, err)
		}
		resp.Body.Close()
		if resp.StatusCode != http.StatusUnprocessableEntity {
			t.Fatalf("%s %s: expected 422, got %d", tc.method, tc.url, resp.StatusCode)
		}
		if got := resp.Header.Get(mediaErrorHeader); got != mediaErrorEmptyFile {
			t.Fatalf("%s %s: expected %s=%q, got %q", tc.method, tc.url, mediaErrorHeader, mediaErrorEmptyFile, got)
		}
		if expose := resp.Header.Get("Access-Control-Expose-Headers"); !strings.Contains(expose, mediaErrorHeader) {
			t.Fatalf("%s %s: Access-Control-Expose-Headers %q missing %s", tc.method, tc.url, expose, mediaErrorHeader)
		}
	}
}
