package main

import "testing"

func TestShouldEnableLinuxTranslucency(t *testing.T) {
	lookupFrom := func(m map[string]string) func(string) (string, bool) {
		return func(k string) (string, bool) {
			v, ok := m[k]
			return v, ok
		}
	}

	cases := []struct {
		name string
		cfg  WindowConfig
		env  map[string]string
		want bool
	}{
		{
			name: "default opaque",
			cfg:  WindowConfig{LinuxWindowTranslucency: false},
			env:  nil,
			want: false,
		},
		{
			name: "hyprland enables automatically",
			cfg:  WindowConfig{LinuxWindowTranslucency: false},
			env:  map[string]string{envHyprlandInstanceSig: "abc123"},
			want: true,
		},
		{
			name: "env 1 enables without hyprland",
			cfg:  WindowConfig{LinuxWindowTranslucency: false},
			env:  map[string]string{envNekoParseTranslucent: "1"},
			want: true,
		},
		{
			name: "env 0 overrides hyprland and persisted true",
			cfg:  WindowConfig{LinuxWindowTranslucency: true},
			env: map[string]string{
				envHyprlandInstanceSig:  "abc123",
				envNekoParseTranslucent: "0",
			},
			want: false,
		},
		{
			name: "persisted true enables when env unset",
			cfg:  WindowConfig{LinuxWindowTranslucency: true},
			env:  nil,
			want: true,
		},
		{
			name: "whitespace hyprland sig remains opaque",
			cfg:  WindowConfig{LinuxWindowTranslucency: false},
			env:  map[string]string{envHyprlandInstanceSig: "   "},
			want: false,
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got := shouldEnableLinuxTranslucency(tc.cfg, lookupFrom(tc.env))
			if got != tc.want {
				t.Fatalf("got %v, want %v", got, tc.want)
			}
		})
	}
}
