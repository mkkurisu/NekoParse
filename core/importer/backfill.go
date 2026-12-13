package importer

import (
	"github.com/mkkurisu/NekoParse/core/db"
	"github.com/mkkurisu/NekoParse/core/models"
)

const mp4ClassifyMetaPrefix = "mp4_classify_v2:"

// BackfillChatGIFs runs a one-time versioned pass re-inspecting video/gif .mp4 files for a chat.
func BackfillChatGIFs(database *db.Database, chatID string) (int64, error) {
	if database == nil || chatID == "" {
		return 0, nil
	}
	metaKey := mp4ClassifyMetaPrefix + chatID
	if val, ok, err := database.GetMeta(metaKey); err != nil {
		return 0, err
	} else if ok && val == "1" {
		return 0, nil
	}

	mediaRoot, err := database.GetMediaRoot(chatID)
	if err != nil {
		return 0, err
	}
	if mediaRoot != "" {
		entries, err := database.ListChatMP4Media(chatID)
		if err != nil {
			return 0, err
		}
		var toGIF, toVideo []string
		for _, entry := range entries {
			want := ClassifyMediaFile(mediaRoot, entry.Filename, entry.MediaType)
			if want == models.MediaGif && entry.MediaType == models.MediaVideo {
				toGIF = append(toGIF, entry.Filename)
			} else if want == models.MediaVideo && entry.MediaType == models.MediaGif {
				toVideo = append(toVideo, entry.Filename)
			}
		}
		updated, err := database.ReclassifyMediaFiles(chatID, toGIF, toVideo)
		if err != nil {
			return 0, err
		}
		if err := database.SetMeta(metaKey, "1"); err != nil {
			return updated, err
		}
		return updated, nil
	}

	if err := database.SetMeta(metaKey, "1"); err != nil {
		return 0, err
	}
	return 0, nil
}
