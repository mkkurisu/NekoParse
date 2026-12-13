//go:build !windows

package main

import "os/exec"

func configureThumbCmd(_ *exec.Cmd) {}
