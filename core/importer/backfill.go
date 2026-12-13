package importer

import (
	"github.com/mkkurisu/NekoParse/core/db"
	"github.com/mkkurisu/NekoParse/core/models"
)

// BackfillChatGIFs inspects existing video .mp4 files for a chat and promotes MP4 GIFs in SQLite.
func BackfillChatGIFs(database *db.Database, chatID string) (int64, error) {
	if database == nil || chatID == "" {
		return 0, nil
	}
	mediaRoot, err := database.GetMediaRoot(chatID)
	if err != nil || mediaRoot == "" {
		return 0, err
	}
	candidates, err := database.ListChatVideoMP4Filenames(chatID)
	if err != nil || len(candidates) == 0 {
		return 0, err
	}

	var toPromote []string
	for _, filename := range candidates {
		if ClassifyMediaFile(mediaRoot, filename, models.MediaVideo) == models.MediaGif {
			toPromote = append(toPromote, filename)
		}
	}
	if len(toPromote) == 0 {
		return 0, nil
	}
	return database.PromoteMediaFilesToGIF(chatID, toPromote)
}
