package main

import (
	"context"
	"errors"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/mkkurisu/NekoParse/core/media"
)

const transcodeTimeout = 60 * time.Second

type transcodeJob struct {
	done chan struct{}
	err  error
}

// TranscodeCache caches browser-compatible H.264/AAC MP4 transcodes when system FFmpeg is installed.
type TranscodeCache struct {
	cacheDir, ffmpegPath string
	resolver             media.RootResolver
	sem                  chan struct{}
	mu                   sync.Mutex
	inflight             map[string]*transcodeJob
}

// NewTranscodeCache initializes an optional system-FFmpeg transcode cache (zero bundled binaries).
func NewTranscodeCache(cacheDir string, resolver media.RootResolver) *TranscodeCache {
	ffmpegPath, _ := findFFmpeg()
	return &TranscodeCache{
		cacheDir: cacheDir, resolver: resolver, ffmpegPath: ffmpegPath,
		sem: make(chan struct{}, 1), inflight: make(map[string]*transcodeJob),
	}
}

// Available reports whether system ffmpeg was discovered on PATH.
func (tc *TranscodeCache) Available() bool { return tc != nil && tc.ffmpegPath != "" }

func (tc *TranscodeCache) safePath(segs ...string) (string, bool) {
	if tc == nil || tc.cacheDir == "" {
		return "", false
	}
	absRoot, err1 := filepath.Abs(tc.cacheDir)
	absTarget, err2 := filepath.Abs(filepath.Join(append([]string{absRoot}, segs...)...))
	if err1 != nil || err2 != nil {
		return "", false
	}
	rel, err := filepath.Rel(absRoot, absTarget)
	if err != nil || rel == "." || rel == ".." || strings.HasPrefix(rel, ".."+string(filepath.Separator)) {
		return "", false
	}
	return absTarget, true
}

// DeleteChat deletes all cached transcodes for chatID.
func (tc *TranscodeCache) DeleteChat(chatID string) error {
	if tc == nil || tc.cacheDir == "" || !isSafeThumbSegment(chatID) {
		return nil
	}
	if chatDir, ok := tc.safePath(chatID); ok {
		return os.RemoveAll(chatDir)
	}
	return errors.New("invalid chat transcode directory")
}

func (tc *TranscodeCache) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	chatID, filename, ok := parseThumbRoute(r.URL.Path)
	if !ok {
		http.Error(w, "invalid transcode path", http.StatusBadRequest)
		return
	}
	if isEmptyMediaFile(tc.resolver, chatID, filename) {
		writeEmptyMediaError(w)
		return
	}
	if !tc.Available() || tc.resolver == nil {
		http.NotFound(w, r)
		return
	}
	outPath, ok := tc.safePath(chatID, filename+".mp4")
	if !ok {
		http.Error(w, "invalid transcode path", http.StatusBadRequest)
		return
	}
	if serveCachedMP4(w, r, outPath, filename) {
		return
	}
	err := tc.ensureTranscoded(chatID, filename, outPath)
	if errors.Is(err, errEmptyMediaFile) {
		writeEmptyMediaError(w)
		return
	}
	if errors.Is(err, context.DeadlineExceeded) {
		http.Error(w, "transcode timeout", http.StatusGatewayTimeout)
		return
	}
	if os.IsNotExist(err) {
		http.NotFound(w, r)
		return
	}
	if err != nil || !serveCachedMP4(w, r, outPath, filename) {
		http.Error(w, "transcode failed", http.StatusInternalServerError)
	}
}

func (tc *TranscodeCache) ensureTranscoded(chatID, filename, outPath string) error {
	key := chatID + "\x00" + filename
	tc.mu.Lock()
	if job, exists := tc.inflight[key]; exists {
		tc.mu.Unlock()
		<-job.done
		return job.err
	}
	job := &transcodeJob{done: make(chan struct{})}
	tc.inflight[key] = job
	tc.mu.Unlock()
	defer func() {
		close(job.done)
		tc.mu.Lock()
		delete(tc.inflight, key)
		tc.mu.Unlock()
	}()

	root, err := tc.resolver.GetMediaRoot(chatID)
	if err == nil {
		if srcPath, ok := media.ResolveSafeFile(root, filename); !ok {
			err = errors.New("invalid media path")
		} else if st, statErr := os.Stat(srcPath); statErr == nil && !st.IsDir() && st.Size() == 0 {
			err = errEmptyMediaFile
		} else if err = os.MkdirAll(filepath.Dir(outPath), 0o755); err == nil {
			err = tc.runTranscode(srcPath, outPath)
		}
	}
	job.err = err
	return err
}

func (tc *TranscodeCache) runTranscode(srcPath, outPath string) error {
	tc.sem <- struct{}{}
	defer func() { <-tc.sem }()
	tmp, err := os.CreateTemp(filepath.Dir(outPath), ".tx-*.mp4")
	if err != nil {
		return err
	}
	tmpPath := tmp.Name()
	_ = tmp.Close()
	ctx, cancel := context.WithTimeout(context.Background(), transcodeTimeout)
	defer cancel()
	cmd := exec.CommandContext(ctx, tc.ffmpegPath, "-v", "error", "-y", "-i", srcPath, "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", "-c:a", "aac", "-movflags", "+faststart", tmpPath)
	hideCmdWindow(cmd)
	if err = cmd.Run(); err == nil {
		err = os.Rename(tmpPath, outPath)
	} else if errors.Is(ctx.Err(), context.DeadlineExceeded) {
		err = context.DeadlineExceeded
	}
	if err != nil {
		_ = os.Remove(tmpPath)
	}
	return err
}

func serveCachedMP4(w http.ResponseWriter, r *http.Request, outPath, filename string) bool {
	f, err := os.Open(outPath)
	if err != nil {
		return false
	}
	defer f.Close()
	if info, err := f.Stat(); err == nil && !info.IsDir() && info.Size() > 0 {
		w.Header().Set("Content-Type", "video/mp4")
		w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		http.ServeContent(w, r, filename+".mp4", info.ModTime(), f)
		return true
	}
	return false
}
