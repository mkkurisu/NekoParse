package main

import (
	"errors"
	"os"
	"path/filepath"
	"testing"
)

func TestFindFFmpegInDirs(t *testing.T) {
	tmp := t.TempDir()
	exeDir := filepath.Join(tmp, "app")
	binDir := filepath.Join(exeDir, "bin")
	cfgDir := filepath.Join(tmp, "cfg", "NekoParse", "bin")
	for _, d := range []string{exeDir, binDir, cfgDir} {
		if err := os.MkdirAll(d, 0o755); err != nil {
			t.Fatal(err)
		}
	}

	binName := ffmpegBinaryName()
	exeBin := filepath.Join(exeDir, binName)
	subBin := filepath.Join(binDir, binName)
	cfgBin := filepath.Join(cfgDir, binName)
	for _, p := range []string{subBin, cfgBin} {
		if err := os.WriteFile(p, []byte("ff"), 0o755); err != nil {
			t.Fatal(err)
		}
	}

	lookCalled := false
	fakeLook := func(string) (string, error) {
		lookCalled = true
		return "/usr/bin/ffmpeg", nil
	}

	// Prefers exeDir/bin over cfgDir and PATH when exeDir has none.
	got, ok := findFFmpegInDirs([]string{exeDir, binDir, cfgDir}, fakeLook)
	if !ok || got != subBin || lookCalled {
		t.Fatalf("expected %q without lookPath, got=%q ok=%v lookCalled=%v", subBin, got, ok, lookCalled)
	}

	// Prefers exeDir directly once binary exists next to executable.
	if err := os.WriteFile(exeBin, []byte("ff"), 0o755); err != nil {
		t.Fatal(err)
	}
	got, ok = findFFmpegInDirs([]string{exeDir, binDir, cfgDir}, fakeLook)
	if !ok || got != exeBin || lookCalled {
		t.Fatalf("expected %q, got=%q ok=%v lookCalled=%v", exeBin, got, ok, lookCalled)
	}

	// Falls back to PATH when dirs have none (or only a directory of the same name).
	emptyDir := filepath.Join(tmp, "empty")
	if err := os.MkdirAll(filepath.Join(emptyDir, binName), 0o755); err != nil {
		t.Fatal(err)
	}
	got, ok = findFFmpegInDirs([]string{emptyDir}, fakeLook)
	if !ok || got != "/usr/bin/ffmpeg" || !lookCalled {
		t.Fatalf("expected PATH fallback, got=%q ok=%v lookCalled=%v", got, ok, lookCalled)
	}

	// Returns false when neither dirs nor PATH have ffmpeg.
	missLook := func(string) (string, error) { return "", errors.New("not found") }
	if got, ok := findFFmpegInDirs([]string{emptyDir}, missLook); ok || got != "" {
		t.Fatalf("expected empty/false, got=%q ok=%v", got, ok)
	}
}
