package main

import (
	"errors"
	"strings"

	"github.com/mkkurisu/NekoParse/core/models"
)

// ListChats returns all imported chats newest first.
func (a *App) ListChats() ([]models.ChatRecord, error) {
	database, err := a.requireDB()
	if err != nil {
		return nil, err
	}
	return database.ListChats()
}

// DeleteChat deletes a chat from SQLite and evicts cached media roots.
func (a *App) DeleteChat(chatID string) error {
	database, err := a.requireDB()
	if err != nil {
		return err
	}
	if err := database.DeleteChat(chatID, a.chatsDir); err != nil {
		return err
	}
	a.mediaServer.InvalidateChat(chatID)
	a.clearChatGIFBackfill(chatID)
	if a.thumbs != nil {
		_ = a.thumbs.DeleteChat(chatID)
	}
	if a.transcoder != nil {
		_ = a.transcoder.DeleteChat(chatID)
	}
	return nil
}

// ListParticipants returns chat participants sorted by message count.
func (a *App) ListParticipants(chatID string) ([]models.Participant, error) {
	database, err := a.requireDB()
	if err != nil {
		return nil, err
	}
	return database.ListParticipants(chatID)
}

// SetSelfParticipant updates the "Who am I?" participant for right-side alignment.
func (a *App) SetSelfParticipant(chatID string, participantID *int64) error {
	database, err := a.requireDB()
	if err != nil {
		return err
	}
	return database.SetSelfParticipant(chatID, participantID)
}

// SetLastReadSeq persists the last-read message sequence ID for resume on reopen.
func (a *App) SetLastReadSeq(chatID string, seqID *int64) error {
	database, err := a.requireDB()
	if err != nil {
		return err
	}
	return database.SetLastReadSeq(chatID, seqID)
}

// GetMessagesPage returns keyset-paginated messages for the requested window.
func (a *App) GetMessagesPage(chatID string, query models.PageQuery) (models.PageResult, error) {
	database, err := a.requireDB()
	if err != nil {
		return models.PageResult{}, err
	}
	return database.GetMessagesPage(chatID, query)
}

// SearchMessages executes FTS5 search with Turkish-aware substring fallback.
func (a *App) SearchMessages(chatID, query string, limit, offset int) (models.SearchResult, error) {
	database, err := a.requireDB()
	if err != nil {
		return models.SearchResult{}, err
	}
	return database.SearchMessages(chatID, query, limit, offset)
}

// ListAvailableDates returns dates with message counts for Date Jump.
func (a *App) ListAvailableDates(chatID string) ([]models.DateCount, error) {
	database, err := a.requireDB()
	if err != nil {
		return nil, err
	}
	return database.ListAvailableDates(chatID)
}

// GetFirstSeqForDate returns the first seq_id for a YYYY-MM-DD date.
func (a *App) GetFirstSeqForDate(chatID, dateKey string) (*int64, error) {
	database, err := a.requireDB()
	if err != nil {
		return nil, err
	}
	return database.GetFirstSeqForDate(chatID, dateKey)
}

// ToggleStar toggles the starred flag on a message.
func (a *App) ToggleStar(_ string, messageID int64) (bool, error) {
	database, err := a.requireDB()
	if err != nil {
		return false, err
	}
	return database.ToggleStar(messageID)
}

// ListStarredMessages returns starred messages newest first.
func (a *App) ListStarredMessages(chatID string) ([]models.MessageRecord, error) {
	database, err := a.requireDB()
	if err != nil {
		return nil, err
	}
	return database.ListStarredMessages(chatID, 500, 0)
}

// ListMediaGallery returns paginated media filtered by optional category and senderID (0 = all).
func (a *App) ListMediaGallery(chatID, category string, senderID int64, limit, offset int) (models.GalleryPage, error) {
	database, err := a.requireDB()
	if err != nil {
		return models.GalleryPage{}, err
	}
	var catPtr *models.GalleryCategory
	if strings.TrimSpace(category) != "" {
		if mt, ok := models.ParseMediaType(category); ok {
			catPtr = &mt
		}
	}
	if catPtr == nil || *catPtr == models.MediaGif || *catPtr == models.MediaVideo {
		a.ensureChatGIFBackfill(database, chatID)
	}
	return database.ListMediaGallery(chatID, catPtr, senderID, limit, offset)
}

// ListMediaSenders returns senders with media in the chat (optionally scoped to category), sorted by media count descending.
func (a *App) ListMediaSenders(chatID, category string) ([]models.MediaSenderCount, error) {
	database, err := a.requireDB()
	if err != nil {
		return nil, err
	}
	var catPtr *models.GalleryCategory
	if strings.TrimSpace(category) != "" {
		if mt, ok := models.ParseMediaType(category); ok {
			catPtr = &mt
		}
	}
	if catPtr == nil || *catPtr == models.MediaGif || *catPtr == models.MediaVideo {
		a.ensureChatGIFBackfill(database, chatID)
	}
	return database.ListMediaSenders(chatID, catPtr)
}

// HasSystemFFmpeg reports whether an optional system ffmpeg binary is available on PATH.
func (a *App) HasSystemFFmpeg() bool {
	return a.transcoder != nil && a.transcoder.Available()
}

// SaveVideoThumb persists a frontend-captured JPEG poster frame to disk.
func (a *App) SaveVideoThumb(chatID, filename, base64Jpeg string) error {
	if a.thumbs == nil {
		return errors.New("thumbnail cache is not initialized")
	}
	return a.thumbs.Save(chatID, filename, base64Jpeg)
}
