package parser

import (
	"strings"
	"unicode/utf8"
)

// IsInvisibleMarker reports Unicode BOM, LRM/RLM, zero-width, and bidi isolate marks.
func IsInvisibleMarker(r rune) bool {
	return r == '\ufeff' ||
		r == '\u061c' ||
		(r >= '\u200b' && r <= '\u200f') ||
		(r >= '\u202a' && r <= '\u202e') ||
		(r >= '\u2066' && r <= '\u2069')
}

// StripInvisibleMarkers removes invisible directional/BOM characters with a zero-alloc fast path.
func StripInvisibleMarkers(s string) string {
	has := false
	for _, r := range s {
		if IsInvisibleMarker(r) {
			has = true
			break
		}
	}
	if !has {
		return s
	}
	var b strings.Builder
	b.Grow(len(s))
	for _, r := range s {
		if !IsInvisibleMarker(r) {
			b.WriteRune(r)
		}
	}
	return b.String()
}

// StripBidiAndReplacement removes invisible bidi/BOM marks, U+FFFD replacement characters,
// and raw invalid UTF-8 byte sequences with a zero-alloc fast path.
func StripBidiAndReplacement(s string) string {
	needsClean := !utf8.ValidString(s)
	if !needsClean {
		for _, r := range s {
			if r == utf8.RuneError || IsInvisibleMarker(r) {
				needsClean = true
				break
			}
		}
	}
	if !needsClean {
		return s
	}
	var b strings.Builder
	b.Grow(len(s))
	for _, r := range s {
		if r != utf8.RuneError && !IsInvisibleMarker(r) {
			b.WriteRune(r)
		}
	}
	return b.String()
}

// NormalizeFilenameKey normalizes a filename for O(1) case-insensitive map lookup.
func NormalizeFilenameKey(name string) string {
	s := strings.ReplaceAll(name, `\`, `/`)
	if idx := strings.LastIndexByte(s, '/'); idx >= 0 {
		s = s[idx+1:]
	}
	return strings.ToLower(strings.TrimSpace(StripBidiAndReplacement(s)))
}
