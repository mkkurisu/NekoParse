package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
)

const (
	envNekoParseTranslucent   = "NEKOPARSE_TRANSLUCENT"
	envHyprlandInstanceSig    = "HYPRLAND_INSTANCE_SIGNATURE"
	windowConfigFileName      = "window_config.json"
)

// WindowConfig persists platform window settings read before wails.Run starts.
type WindowConfig struct {
	LinuxWindowTranslucency bool `json:"linuxWindowTranslucency"`
}

func windowConfigPath() (string, error) {
	cfgDir, err := os.UserConfigDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(cfgDir, "NekoParse", windowConfigFileName), nil
}

func loadWindowConfig() WindowConfig {
	path, err := windowConfigPath()
	if err != nil {
		return WindowConfig{}
	}
	data, err := os.ReadFile(path)
	if err != nil {
		return WindowConfig{}
	}
	var cfg WindowConfig
	if err := json.Unmarshal(data, &cfg); err != nil {
		return WindowConfig{}
	}
	return cfg
}

func saveWindowConfig(cfg WindowConfig) error {
	path, err := windowConfigPath()
	if err != nil {
		return err
	}
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return err
	}
	data, err := json.MarshalIndent(cfg, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(path, data, 0o644)
}

func shouldEnableLinuxTranslucency(
	cfg WindowConfig,
	lookupEnv func(string) (string, bool),
) bool {
	if raw, ok := lookupEnv(envNekoParseTranslucent); ok {
		switch strings.ToLower(strings.TrimSpace(raw)) {
		case "0", "false":
			return false
		case "1", "true":
			return true
		}
	}
	if sig, ok := lookupEnv(envHyprlandInstanceSig); ok && strings.TrimSpace(sig) != "" {
		return true
	}
	return cfg.LinuxWindowTranslucency
}

// GetLinuxWindowTranslucency reports the persisted Linux experimental translucency preference.
func (a *App) GetLinuxWindowTranslucency() bool {
	return loadWindowConfig().LinuxWindowTranslucency
}

// SetLinuxWindowTranslucency persists the Linux experimental translucency preference (applies on restart).
func (a *App) SetLinuxWindowTranslucency(enabled bool) error {
	cfg := loadWindowConfig()
	cfg.LinuxWindowTranslucency = enabled
	return saveWindowConfig(cfg)
}
