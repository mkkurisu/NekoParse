package importer

import (
	"encoding/binary"
	"io"
	"os"
	"path/filepath"
	"strings"

	"github.com/mkkurisu/NekoParse/core/models"
)

const (
	maxMP4Boxes     = 2048
	maxMP4Depth     = 8
	maxMP4BoxReadSz = 1024 * 1024
)

// MP4Meta summarizes duration, audio-track, and HEVC codec presence from MP4 headers.
type MP4Meta struct {
	DurationSec float64
	HasAudio    bool
	IsHEVC      bool
	Valid       bool
}

// InspectMP4 reads only MP4 container boxes via seeking to extract duration and audio presence.
func InspectMP4(r io.ReadSeeker, fileSize int64) MP4Meta {
	if r == nil || fileSize < 8 {
		return MP4Meta{}
	}
	var meta MP4Meta
	seen := 0
	scanMP4Boxes(r, 0, fileSize, 0, &seen, &meta)
	return meta
}

// InspectMP4File opens path and inspects its MP4 box headers without reading media payloads.
func InspectMP4File(path string) MP4Meta {
	f, err := os.Open(path)
	if err != nil {
		return MP4Meta{}
	}
	defer f.Close()

	st, err := f.Stat()
	if err != nil || st.IsDir() {
		return MP4Meta{}
	}
	return InspectMP4(f, st.Size())
}

// ClassifyMediaFile refines detected media types using MP4 container headers for GIF clips.
func ClassifyMediaFile(mediaRoot, filename string, detected models.MediaType) models.MediaType {
	base := strings.ToLower(filepath.Base(strings.ReplaceAll(filename, `\`, `/`)))
	ext := strings.ToLower(filepath.Ext(base))
	if ext == ".gif" || strings.HasPrefix(base, "gif-") {
		return models.MediaGif
	}
	if (detected != models.MediaVideo && detected != models.MediaGif) || (ext != ".mp4" && ext != ".m4v") {
		return detected
	}
	if mediaRoot == "" || filename == "" {
		return models.MediaVideo
	}
	meta := InspectMP4File(filepath.Join(mediaRoot, filepath.Base(filename)))
	if !meta.Valid || meta.DurationSec <= 0 {
		return models.MediaVideo
	}
	if !meta.HasAudio && !meta.IsHEVC && meta.DurationSec <= 10.0 {
		return models.MediaGif
	}
	return models.MediaVideo
}

func scanMP4Boxes(r io.ReadSeeker, start, end int64, depth int, seen *int, meta *MP4Meta) {
	if depth > maxMP4Depth || start < 0 || start >= end {
		return
	}
	pos := start
	var hdr [16]byte
	for pos+8 <= end && *seen < maxMP4Boxes {
		*seen++
		if _, err := r.Seek(pos, io.SeekStart); err != nil {
			return
		}
		if _, err := io.ReadFull(r, hdr[:8]); err != nil {
			return
		}
		sz := int64(binary.BigEndian.Uint32(hdr[0:4]))
		typ := string(hdr[4:8])
		hdrSz := int64(8)

		if sz == 1 {
			if pos+16 > end {
				return
			}
			if _, err := io.ReadFull(r, hdr[8:16]); err != nil {
				return
			}
			extSz := binary.BigEndian.Uint64(hdr[8:16])
			if extSz < 16 || extSz > uint64(end-pos) {
				return
			}
			sz = int64(extSz)
			hdrSz = 16
		} else if sz == 0 {
			sz = end - pos
		}

		if sz < hdrSz || pos+sz > end {
			return
		}
		payloadStart := pos + hdrSz
		boxEnd := pos + sz

		switch typ {
		case "moov", "trak", "mdia", "minf", "stbl":
			scanMP4Boxes(r, payloadStart, boxEnd, depth+1, seen, meta)
		case "mvhd":
			parseMVHD(r, payloadStart, boxEnd, meta)
		case "hdlr":
			parseHDLR(r, payloadStart, boxEnd, meta)
		case "stsd":
			parseSTSD(r, payloadStart, boxEnd, meta)
		}
		pos = boxEnd
	}
}

func parseMVHD(r io.ReadSeeker, start, end int64, meta *MP4Meta) {
	payloadLen := end - start
	if payloadLen < 20 || payloadLen > maxMP4BoxReadSz {
		return
	}
	var buf [32]byte
	n := min(int(payloadLen), len(buf))
	if _, err := r.Seek(start, io.SeekStart); err != nil {
		return
	}
	if _, err := io.ReadFull(r, buf[:n]); err != nil {
		return
	}
	switch buf[0] {
	case 0:
		if n < 20 {
			return
		}
		timescale := binary.BigEndian.Uint32(buf[12:16])
		duration := binary.BigEndian.Uint32(buf[16:20])
		if timescale > 0 {
			meta.DurationSec = float64(duration) / float64(timescale)
			meta.Valid = true
		}
	case 1:
		if n < 32 {
			return
		}
		timescale := binary.BigEndian.Uint32(buf[20:24])
		duration := binary.BigEndian.Uint64(buf[24:32])
		if timescale > 0 {
			meta.DurationSec = float64(duration) / float64(timescale)
			meta.Valid = true
		}
	}
}

func parseHDLR(r io.ReadSeeker, start, end int64, meta *MP4Meta) {
	if end-start < 12 {
		return
	}
	var buf [12]byte
	if _, err := r.Seek(start, io.SeekStart); err != nil {
		return
	}
	if _, err := io.ReadFull(r, buf[:]); err != nil {
		return
	}
	if string(buf[8:12]) == "soun" {
		meta.HasAudio = true
	}
}

func parseSTSD(r io.ReadSeeker, start, end int64, meta *MP4Meta) {
	if end-start < 16 {
		return
	}
	var hdr [8]byte
	if _, err := r.Seek(start, io.SeekStart); err != nil {
		return
	}
	if _, err := io.ReadFull(r, hdr[:]); err != nil {
		return
	}
	entryCount := min(int(binary.BigEndian.Uint32(hdr[4:8])), 32)
	pos := start + 8
	for i := 0; i < entryCount && pos+8 <= end; i++ {
		if _, err := r.Seek(pos, io.SeekStart); err != nil {
			return
		}
		if _, err := io.ReadFull(r, hdr[:]); err != nil {
			return
		}
		sz := int64(binary.BigEndian.Uint32(hdr[0:4]))
		fourcc := string(hdr[4:8])
		if fourcc == "hvc1" || fourcc == "hev1" {
			meta.IsHEVC = true
		}
		if sz < 8 || pos+sz > end {
			return
		}
		pos += sz
	}
}
