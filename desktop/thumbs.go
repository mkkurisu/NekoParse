package main

import (
	"encoding/base64"
	"errors"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"

	"github.com/mkkurisu/NekoParse/core/media"
)

const (
	maxThumbBytes     = 256 * 1024
	maxThumbBase64Len = 360 * 1024
)

type thumbJob struct {
	done chan struct{}
	err  error
}

// ThumbCache caches JPEG poster frames for videos and MP4-GIFs on disk.
type ThumbCache struct {
	thumbsDir  string
	resolver   media.RootResolver
	ffmpegPath string
	sem        chan struct{}
	mu         sync.Mutex
	inflight   map[string]*thumbJob
}

// NewThumbCache creates a disk-backed thumbnail cache with optional ffmpeg extraction.
func NewThumbCache(thumbsDir string, resolver media.RootResolver) *ThumbCache {
	ffmpegPath, _ := findFFmpeg()
	return &ThumbCache{
		thumbsDir:  thumbsDir,
		resolver:   resolver,
		ffmpegPath: ffmpegPath,
		sem:        make(chan struct{}, 2),
		inflight:   make(map[string]*thumbJob),
	}
}

func isSafeThumbSegment(seg string) bool {
	if seg == "" || seg == "." || seg == ".." || strings.Contains(seg, "..") {
		return false
	}
	return !strings.ContainsAny(seg, "/\\:\x00")
}

func (tc *ThumbCache) safeThumbPath(chatID, filename string) (string, bool) {
	if tc == nil || tc.thumbsDir == "" || !isSafeThumbSegment(chatID) || !isSafeThumbSegment(filename) {
		return "", false
	}
	absRoot, err := filepath.Abs(tc.thumbsDir)
	if err != nil {
		return "", false
	}
	absTarget, err := filepath.Abs(filepath.Join(absRoot, chatID, filename+".jpg"))
	if err != nil {
		return "", false
	}
	rel, err := filepath.Rel(absRoot, absTarget)
	if err != nil || rel == "." || rel == ".." || strings.HasPrefix(rel, ".."+string(filepath.Separator)) {
		return "", false
	}
	return absTarget, true
}

// Save decodes and atomically stores a JPEG thumbnail captured by the frontend.
func (tc *ThumbCache) Save(chatID, filename, base64Jpeg string) error {
	dst, ok := tc.safeThumbPath(chatID, filename)
	if !ok {
		return errors.New("invalid thumbnail path")
	}
	raw := strings.TrimSpace(base64Jpeg)
	if strings.HasPrefix(raw, "data:") {
		idx := strings.Index(raw, ";base64,")
		if idx < 0 {
			return errors.New("invalid data URL")
		}
		raw = raw[idx+len(";base64,"):]
	}
	if len(raw) == 0 || len(raw) > maxThumbBase64Len {
		return errors.New("thumbnail payload size out of bounds")
	}
	data, err := base64.StdEncoding.DecodeString(raw)
	if err != nil {
		return errors.New("invalid base64 thumbnail")
	}
	if len(data) < 2 || len(data) > maxThumbBytes || data[0] != 0xFF || data[1] != 0xD8 {
		return errors.New("invalid JPEG thumbnail")
	}
	if err := os.MkdirAll(filepath.Dir(dst), 0o755); err != nil {
		return err
	}
	tmp, err := os.CreateTemp(filepath.Dir(dst), ".tmp-*.jpg")
	if err != nil {
		return err
	}
	tmpName := tmp.Name()
	if _, err := tmp.Write(data); err != nil {
		_ = tmp.Close()
		_ = os.Remove(tmpName)
		return err
	}
	if err := tmp.Close(); err != nil {
		_ = os.Remove(tmpName)
		return err
	}
	if err := os.Rename(tmpName, dst); err != nil {
		_ = os.Remove(tmpName)
		return err
	}
	return nil
}

// DeleteChat removes all cached thumbnails belonging to chatID.
func (tc *ThumbCache) DeleteChat(chatID string) error {
	if tc == nil || tc.thumbsDir == "" || !isSafeThumbSegment(chatID) {
		return nil
	}
	absRoot, err := filepath.Abs(tc.thumbsDir)
	if err != nil {
		return err
	}
	chatDir, err := filepath.Abs(filepath.Join(absRoot, chatID))
	if err != nil {
		return err
	}
	rel, err := filepath.Rel(absRoot, chatDir)
	if err != nil || rel == "." || rel == ".." || strings.HasPrefix(rel, ".."+string(filepath.Separator)) {
		return errors.New("invalid chat thumbnail directory")
	}
	return os.RemoveAll(chatDir)
}

func (tc *ThumbCache) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	chatID, filename, ok := parseThumbRoute(r.URL.Path)
	if !ok {
		http.Error(w, "invalid thumbnail path", http.StatusBadRequest)
		return
	}
	cachePath, ok := tc.safeThumbPath(chatID, filename)
	if !ok {
		http.Error(w, "invalid thumbnail path", http.StatusBadRequest)
		return
	}
	if serveCachedThumb(w, r, cachePath, filename) {
		return
	}
	if isEmptyMediaFile(tc.resolver, chatID, filename) {
		writeEmptyMediaError(w)
		return
	}
	if tc.ffmpegPath == "" || tc.resolver == nil {
		http.NotFound(w, r)
		return
	}
	err := tc.ensureFFmpegThumb(chatID, filename, cachePath)
	if errors.Is(err, errEmptyMediaFile) {
		writeEmptyMediaError(w)
		return
	}
	if err != nil || !serveCachedThumb(w, r, cachePath, filename) {
		http.NotFound(w, r)
	}
}

func parseThumbRoute(rawPath string) (string, string, bool) {
	if strings.ContainsRune(rawPath, '\\') || strings.ContainsRune(rawPath, '\x00') {
		return "", "", false
	}
	parts := strings.Split(strings.TrimPrefix(rawPath, "/"), "/")
	if len(parts) != 2 || !isSafeThumbSegment(parts[0]) || !isSafeThumbSegment(parts[1]) {
		return "", "", false
	}
	return parts[0], parts[1], true
}

func serveCachedThumb(w http.ResponseWriter, r *http.Request, cachePath, filename string) bool {
	f, err := os.Open(cachePath)
	if err != nil {
		return false
	}
	defer f.Close()
	info, err := f.Stat()
	if err != nil || info.IsDir() || info.Size() == 0 {
		return false
	}
	w.Header().Set("Content-Type", "image/jpeg")
	w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	http.ServeContent(w, r, filename+".jpg", info.ModTime(), f)
	return true
}
