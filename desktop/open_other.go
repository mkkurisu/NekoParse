//go:build !windows

package main

import (
	"os/exec"
	"runtime"
)

func launchSystemFile(targetPath string) error {
	var cmd *exec.Cmd
	if runtime.GOOS == "darwin" {
		cmd = exec.Command("open", targetPath)
	} else {
		cmd = exec.Command("xdg-open", targetPath)
	}
	return cmd.Start()
}
