package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestIsZipPath(t *testing.T) {
	cases := []struct {
		path string
		want bool
	}{
		{"chat.zip", true},
		{"CHAT.ZIP", true},
		{"/tmp/export.Zip", true},
		{"notes.txt", false},
		{"archive", false},
		{"archive.zip.bak", false},
	}
	for _, tc := range cases {
		if got := isZipPath(tc.path); got != tc.want {
			t.Errorf("isZipPath(%q) = %v, want %v", tc.path, got, tc.want)
		}
	}
}

func TestZipDialogFilters(t *testing.T) {
	filters := zipDialogFilters("ZIP Arşivleri (*.zip)", "Tüm Dosyalar (*)")
	if len(filters) != 2 {
		t.Fatalf("len(filters) = %d, want 2", len(filters))
	}
	if filters[0].Pattern != "*.zip;*.ZIP" || filters[1].Pattern != "*" {
		t.Fatalf("unexpected filter patterns: %+v", filters)
	}
	if filters[0].DisplayName != "ZIP Arşivleri (*.zip)" || filters[1].DisplayName != "Tüm Dosyalar (*)" {
		t.Fatalf("unexpected filter display names: %+v", filters)
	}

	defaults := zipDialogFilters("", "")
	if defaults[0].DisplayName != "ZIP Archives (*.zip)" || defaults[1].DisplayName != "All Files (*)" {
		t.Fatalf("unexpected default filter names: %+v", defaults)
	}
}

func TestValidatePickedPath(t *testing.T) {
	tmp := t.TempDir()
	zipFile := filepath.Join(tmp, "sample.ZIP")
	if err := os.WriteFile(zipFile, []byte("PK"), 0o644); err != nil {
		t.Fatal(err)
	}
	txtFile := filepath.Join(tmp, "sample.txt")
	if err := os.WriteFile(txtFile, []byte("hi"), 0o644); err != nil {
		t.Fatal(err)
	}

	if err := validatePickedPath(zipFile, true); err != nil {
		t.Fatalf("expected existing .ZIP to pass, got %v", err)
	}
	if err := validatePickedPath(txtFile, true); err == nil || !strings.Contains(err.Error(), errCodeNotZip) {
		t.Fatalf("expected %s for non-zip, got %v", errCodeNotZip, err)
	}
	missing := filepath.Join(tmp, "missing.zip")
	if err := validatePickedPath(missing, true); err == nil || !strings.Contains(err.Error(), errCodeUnreadablePath) {
		t.Fatalf("expected %s for missing file, got %v", errCodeUnreadablePath, err)
	}
}
