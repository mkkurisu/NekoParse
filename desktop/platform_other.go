//go:build !linux

package main

import (
	"runtime"

	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/linux"
	"github.com/wailsapp/wails/v2/pkg/options/windows"
)

func buildPlatformWindowOptions(_ WindowConfig) (bool, *options.RGBA, *linux.Options, *windows.Options) {
	if runtime.GOOS == "windows" {
		return true,
			&options.RGBA{R: 12, G: 16, B: 26, A: 0},
			nil,
			&windows.Options{
				Theme:                windows.Dark,
				WebviewGpuIsDisabled: false,
				WebviewIsTransparent: true,
				WindowIsTranslucent:  true,
				BackdropType:         windows.Acrylic,
			}
	}
	return false, &options.RGBA{R: 10, G: 10, B: 12, A: 255}, nil, nil
}
