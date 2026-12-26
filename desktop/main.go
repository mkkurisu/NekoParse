package main

import (
	"embed"
	"log"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
)

//go:embed all:frontend/dist
var assets embed.FS

func main() {
	winCfg := loadWindowConfig()
	translucent, bgColor, linuxOpts, winOpts := buildPlatformWindowOptions(winCfg)
	app := NewApp(translucent)

	err := wails.Run(&options.App{
		Title:            "NekoParse",
		Width:            1024,
		Height:           600,
		MinWidth:         720,
		MinHeight:        480,
		BackgroundColour: bgColor,
		AssetServer: &assetserver.Options{
			Assets: assets,
		},
		Linux:      linuxOpts,
		Windows:    winOpts,
		OnStartup:  app.startup,
		OnShutdown: app.shutdown,
		Bind: []any{
			app,
		},
	})
	if err != nil {
		log.Fatal(err)
	}
}
