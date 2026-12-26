package main

import (
	"errors"
	"math"
	"strings"
	"time"

	"github.com/mkkurisu/NekoParse/core/db"
)

// GetChatScrollState returns the persisted scroll anchor for chatID, or nil if unset.
func (a *App) GetChatScrollState(chatID string) (*db.ChatScrollState, error) {
	id := strings.TrimSpace(chatID)
	if id == "" {
		return nil, errors.New("chatID is required")
	}
	database, err := a.requireDB()
	if err != nil {
		return nil, err
	}
	return database.GetChatScrollState(id)
}

// SaveChatScrollState validates and persists the scroll anchor for chatID.
func (a *App) SaveChatScrollState(chatID string, anchorMessageID int64, pixelOffset float64, atBottom bool) error {
	id := strings.TrimSpace(chatID)
	if id == "" {
		return errors.New("chatID is required")
	}
	if anchorMessageID < 0 {
		return errors.New("anchorMessageID must be non-negative")
	}
	if math.IsNaN(pixelOffset) || math.IsInf(pixelOffset, 0) {
		pixelOffset = 0
	}
	database, err := a.requireDB()
	if err != nil {
		return err
	}
	return database.UpsertChatScrollState(db.ChatScrollState{
		ChatID:          id,
		AnchorMessageID: anchorMessageID,
		PixelOffset:     pixelOffset,
		AtBottom:        atBottom,
		UpdatedAt:       time.Now().UnixMilli(),
	})
}
