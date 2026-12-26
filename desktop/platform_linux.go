//go:build linux

package main

import (
	"os"

	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/linux"
	"github.com/wailsapp/wails/v2/pkg/options/windows"
)

func buildPlatformWindowOptions(cfg WindowConfig) (bool, *options.RGBA, *linux.Options, *windows.Options) {
	translucent := shouldEnableLinuxTranslucency(cfg, os.LookupEnv)
	bg := &options.RGBA{R: 10, G: 10, B: 12, A: 255}
	if translucent {
		bg = &options.RGBA{R: 12, G: 16, B: 26, A: 0}
	}
	linuxOpts := &linux.Options{
		WindowIsTranslucent: translucent,
		WebviewGpuPolicy:    linux.WebviewGpuPolicyOnDemand,
		ProgramName:         "nekoparse",
	}
	return translucent, bg, linuxOpts, nil
}
