package main

import "testing"

func TestApplyLinuxWebKitEnv(t *testing.T) {
	makeEnv := func(initial map[string]string) (func(string) (string, bool), func(string, string) error, map[string]string) {
		env := make(map[string]string, len(initial))
		for k, v := range initial {
			env[k] = v
		}
		lookup := func(k string) (string, bool) {
			v, ok := env[k]
			return v, ok
		}
		set := func(k, v string) error {
			env[k] = v
			return nil
		}
		return lookup, set, env
	}

	t.Run("defaults dmabuf renderer off when unset", func(t *testing.T) {
		lookup, set, env := makeEnv(nil)
		applyLinuxWebKitEnv([]string{"nekoparse"}, lookup, set)
		if env[envWebKitDisableDMABUF] != "1" {
			t.Fatalf("expected %s=1, got %q", envWebKitDisableDMABUF, env[envWebKitDisableDMABUF])
		}
		if _, ok := env[envLibGLAlwaysSoftware]; ok {
			t.Fatalf("did not expect %s to be set", envLibGLAlwaysSoftware)
		}
		if _, ok := env[envWebKitDisableCompositing]; ok {
			t.Fatalf("did not expect %s to be set", envWebKitDisableCompositing)
		}
	})

	t.Run("preserves explicit override", func(t *testing.T) {
		lookup, set, env := makeEnv(map[string]string{
			envWebKitDisableDMABUF: "0",
		})
		applyLinuxWebKitEnv([]string{"nekoparse"}, lookup, set)
		if env[envWebKitDisableDMABUF] != "0" {
			t.Fatalf("expected explicit override 0 to persist, got %q", env[envWebKitDisableDMABUF])
		}
	})

	t.Run("software render flag sets software env vars without overriding explicit values", func(t *testing.T) {
		lookup, set, env := makeEnv(map[string]string{
			envLibGLAlwaysSoftware: "0",
		})
		applyLinuxWebKitEnv([]string{"nekoparse", flagSoftwareRender}, lookup, set)
		if env[envWebKitDisableDMABUF] != "1" {
			t.Fatalf("expected %s=1, got %q", envWebKitDisableDMABUF, env[envWebKitDisableDMABUF])
		}
		if env[envLibGLAlwaysSoftware] != "0" {
			t.Fatalf("expected explicit %s=0 preserved, got %q", envLibGLAlwaysSoftware, env[envLibGLAlwaysSoftware])
		}
		if env[envWebKitDisableCompositing] != "1" {
			t.Fatalf("expected %s=1, got %q", envWebKitDisableCompositing, env[envWebKitDisableCompositing])
		}
	})
}
