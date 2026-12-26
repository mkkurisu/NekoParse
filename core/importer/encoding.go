package importer

import (
	"archive/zip"
	"strings"
	"unicode"
	"unicode/utf8"

	"golang.org/x/text/encoding/charmap"
)

// cp857Overrides lists the exact IBM857 byte differences relative to IBM850.
// Unassigned slots (0xD5, 0xE7, 0xF2) map to utf8.RuneError.
var cp857Overrides = map[byte]rune{
	0x8D: 'ı',
	0x98: 'İ',
	0x9E: 'Ş',
	0x9F: 'ş',
	0xA6: 'Ğ',
	0xA7: 'ğ',
	0xD0: 'º',
	0xD1: 'ª',
	0xD5: utf8.RuneError,
	0xE7: utf8.RuneError,
	0xE8: '×',
	0xEC: 'ì',
	0xED: 'ÿ',
	0xF2: utf8.RuneError,
}

type decodedScore struct {
	replacementCount int
	nonPrintCount    int
	letterDelta      int
}

// decodeZipEntryName normalizes archive/zip entry names.
// Valid UTF-8 entries (NonUTF8 == false && utf8.ValidString) and pure ASCII names
// are returned untouched. Otherwise raw bytes are decoded with fallback priority
// Windows-1254 -> CodePage857 -> CodePage437.
func decodeZipEntryName(zf *zip.File) string {
	raw := zf.Name
	if !zf.NonUTF8 && utf8.ValidString(raw) {
		return raw
	}
	if isASCII(raw) {
		return raw
	}

	rawBytes := []byte(raw)
	candidates := make([]string, 0, 3)
	if decoded, err := charmap.Windows1254.NewDecoder().Bytes(rawBytes); err == nil {
		candidates = append(candidates, string(decoded))
	}
	candidates = append(candidates, decodeCodePage857(rawBytes))
	if decoded, err := charmap.CodePage437.NewDecoder().Bytes(rawBytes); err == nil {
		candidates = append(candidates, string(decoded))
	}

	bestName := raw
	var bestScore decodedScore
	hasBest := false

	for _, candidate := range candidates {
		if !utf8.ValidString(candidate) {
			continue
		}
		sc := scoreDecodedName(candidate)
		if !hasBest || isBetterScore(sc, bestScore) {
			bestName = candidate
			bestScore = sc
			hasBest = true
		}
	}
	return bestName
}

func decodeCodePage857(raw []byte) string {
	dec := charmap.CodePage850.NewDecoder()
	var b strings.Builder
	b.Grow(len(raw) * 2)
	for _, ch := range raw {
		if ch < 0x80 {
			b.WriteByte(ch)
			continue
		}
		if r, ok := cp857Overrides[ch]; ok {
			b.WriteRune(r)
			continue
		}
		out, err := dec.Bytes([]byte{ch})
		if err != nil {
			b.WriteRune(utf8.RuneError)
			continue
		}
		b.Write(out)
	}
	return b.String()
}

func isASCII(s string) bool {
	for i := 0; i < len(s); i++ {
		if s[i] >= 0x80 {
			return false
		}
	}
	return true
}

func scoreDecodedName(s string) decodedScore {
	var sc decodedScore
	for _, r := range s {
		if r == utf8.RuneError {
			sc.replacementCount++
			continue
		}
		if !unicode.IsPrint(r) {
			sc.nonPrintCount++
		}
		if unicode.IsLetter(r) {
			sc.letterDelta++
		} else if unicode.IsSymbol(r) {
			sc.letterDelta--
		}
	}
	return sc
}

func isBetterScore(a, b decodedScore) bool {
	if a.replacementCount != b.replacementCount {
		return a.replacementCount < b.replacementCount
	}
	if a.nonPrintCount != b.nonPrintCount {
		return a.nonPrintCount < b.nonPrintCount
	}
	return a.letterDelta > b.letterDelta
}
