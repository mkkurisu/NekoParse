package main

import (
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
)

func ffmpegBinaryName() string {
	if runtime.GOOS == "windows" {
		return "ffmpeg.exe"
	}
	return "ffmpeg"
}

func findFFmpegInDirs(dirs []string, lookPath func(string) (string, error)) (string, bool) {
	binName := ffmpegBinaryName()
	for _, dir := range dirs {
		if dir == "" {
			continue
		}
		cand := filepath.Join(dir, binName)
		st, err := os.Stat(cand)
		if err != nil || st.IsDir() {
			continue
		}
		if runtime.GOOS != "windows" && st.Mode()&0o111 == 0 {
			continue
		}
		return cand, true
	}
	if lookPath != nil {
		if p, err := lookPath("ffmpeg"); err == nil && p != "" {
			return p, true
		}
	}
	return "", false
}

func findFFmpeg() (string, bool) {
	var dirs []string
	if exe, err := os.Executable(); err == nil && exe != "" {
		if resolved, err := filepath.EvalSymlinks(exe); err == nil && resolved != "" {
			exe = resolved
		}
		exeDir := filepath.Dir(exe)
		dirs = append(dirs, exeDir, filepath.Join(exeDir, "bin"))
	}
	if cfgDir, err := os.UserConfigDir(); err == nil && cfgDir != "" {
		dirs = append(dirs, filepath.Join(cfgDir, "NekoParse", "bin"))
	}
	return findFFmpegInDirs(dirs, exec.LookPath)
}
