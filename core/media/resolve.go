package media

import (
	"os"
	"path/filepath"
	"strings"
	"unicode"
	"unicode/utf8"
)

func isInvisibleMark(r rune) bool {
	return r == '\ufeff' ||
		r == '\u061c' ||
		(r >= '\u200b' && r <= '\u200f') ||
		(r >= '\u202a' && r <= '\u202e') ||
		(r >= '\u2066' && r <= '\u2069')
}

func stripInvisibleMarks(s string) string {
	has := false
	for _, r := range s {
		if isInvisibleMark(r) {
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
		if !isInvisibleMark(r) {
			b.WriteRune(r)
		}
	}
	return b.String()
}

func foldRune(r rune) rune {
	switch r {
	case 'ı', 'ì', 'í', 'î', 'ï':
		return 'i'
	case 'ç', 'ć', 'č':
		return 'c'
	case 'ğ':
		return 'g'
	case 'ş', 'ś', 'š':
		return 's'
	case 'ö', 'ò', 'ó', 'ô', 'õ', 'ø':
		return 'o'
	case 'ü', 'ù', 'ú', 'û':
		return 'u'
	case 'ä', 'à', 'á', 'â', 'ã', 'å':
		return 'a'
	case 'è', 'é', 'ê', 'ë':
		return 'e'
	case 'ñ':
		return 'n'
	case 'ý', 'ÿ':
		return 'y'
	case 'ž':
		return 'z'
	default:
		return r
	}
}

func foldFilename(name string) string {
	s := strings.ToLower(strings.TrimSpace(stripInvisibleMarks(name)))
	var b strings.Builder
	b.Grow(len(s))
	for _, r := range s {
		if r == utf8.RuneError || unicode.Is(unicode.Mn, r) {
			continue
		}
		b.WriteRune(foldRune(r))
	}
	return b.String()
}

func isSafeSegment(seg string) bool {
	if seg == "" || seg == "." || seg == ".." || strings.Contains(seg, "..") {
		return false
	}
	return !strings.ContainsAny(seg, `/\:`+"\x00")
}

// ResolveSafeFile validates filename and resolves it safely inside root,
// tolerating invisible bidi marks and NFC/NFD Unicode differences on disk.
func ResolveSafeFile(root, filename string) (string, bool) {
	clean := stripInvisibleMarks(filename)
	if !isSafeSegment(filename) || !isSafeSegment(clean) {
		return "", false
	}
	exactPath, ok := safeJoinFile(root, clean)
	if !ok {
		return "", false
	}
	if st, err := os.Stat(exactPath); err == nil && !st.IsDir() {
		return exactPath, true
	}

	absRoot, err := filepath.Abs(root)
	if err != nil {
		return exactPath, true
	}
	entries, err := os.ReadDir(absRoot)
	if err != nil {
		return exactPath, true
	}
	want := foldFilename(clean)
	for _, entry := range entries {
		if entry.IsDir() {
			continue
		}
		if foldFilename(entry.Name()) == want {
			if matched, ok := safeJoinFile(absRoot, entry.Name()); ok {
				return matched, true
			}
		}
	}
	return exactPath, true
}

func safeJoinFile(root, filename string) (string, bool) {
	absRoot, err := filepath.Abs(root)
	if err != nil {
		return "", false
	}
	target := filepath.Join(absRoot, filepath.Base(filename))
	absTarget, err := filepath.Abs(target)
	if err != nil {
		return "", false
	}
	rel, err := filepath.Rel(absRoot, absTarget)
	if err != nil || rel == "." || rel == ".." || strings.HasPrefix(rel, ".."+string(filepath.Separator)) {
		return "", false
	}
	return absTarget, true
}
