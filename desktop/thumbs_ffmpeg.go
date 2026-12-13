package main

import (
	"context"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"time"

	"github.com/mkkurisu/NekoParse/core/media"
)

const thumbFFmpegTimeout = 5 * time.Second

func (tc *ThumbCache) ensureFFmpegThumb(chatID, filename, cachePath string) error {
	key := chatID + "\x00" + filename
	tc.mu.Lock()
	if job, exists := tc.inflight[key]; exists {
		tc.mu.Unlock()
		<-job.done
		return job.err
	}
	job := &thumbJob{done: make(chan struct{})}
	tc.inflight[key] = job
	tc.mu.Unlock()

	defer func() {
		close(job.done)
		tc.mu.Lock()
		delete(tc.inflight, key)
		tc.mu.Unlock()
	}()

	root, err := tc.resolver.GetMediaRoot(chatID)
	if err != nil {
		job.err = err
		return err
	}
	srcPath, ok := media.ResolveSafeFile(root, filename)
	if !ok {
		job.err = errors.New("invalid media path")
		return job.err
	}
	if st, statErr := os.Stat(srcPath); statErr == nil && !st.IsDir() && st.Size() == 0 {
		job.err = errEmptyMediaFile
		return job.err
	}
	if err := os.MkdirAll(filepath.Dir(cachePath), 0o755); err != nil {
		job.err = err
		return err
	}

	tc.sem <- struct{}{}
	defer func() { <-tc.sem }()

	tmp, err := os.CreateTemp(filepath.Dir(cachePath), ".ff-*.jpg")
	if err != nil {
		job.err = err
		return err
	}
	tmpPath := tmp.Name()
	_ = tmp.Close()

	if !tc.runFFmpeg(srcPath, tmpPath, "00:00:00.2") && !tc.runFFmpeg(srcPath, tmpPath, "0") {
		_ = os.Remove(tmpPath)
		job.err = errors.New("ffmpeg thumbnail failed")
		return job.err
	}
	if err := os.Rename(tmpPath, cachePath); err != nil {
		_ = os.Remove(tmpPath)
		job.err = err
		return err
	}
	return nil
}

func (tc *ThumbCache) runFFmpeg(srcPath, outPath, seek string) bool {
	ctx, cancel := context.WithTimeout(context.Background(), thumbFFmpegTimeout)
	defer cancel()
	cmd := exec.CommandContext(ctx, tc.ffmpegPath, "-v", "error", "-y", "-ss", seek, "-i", srcPath, "-frames:v", "1", "-vf", "scale=320:-2", "-q:v", "5", outPath)
	hideCmdWindow(cmd)
	if err := cmd.Run(); err != nil {
		return false
	}
	st, err := os.Stat(outPath)
	return err == nil && !st.IsDir() && st.Size() > 0
}
