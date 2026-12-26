//go:build linux

package main

import "os"

func init() {
	applyLinuxWebKitEnv(os.Args, os.LookupEnv, os.Setenv)
}
