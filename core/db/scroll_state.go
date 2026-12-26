package db

import (
	"database/sql"
	"errors"
	"time"
)

// ChatScrollState stores the last persisted scroll anchor for a single chat.
type ChatScrollState struct {
	ChatID          string  `json:"chat_id"`
	AnchorMessageID int64   `json:"anchor_message_id"`
	PixelOffset     float64 `json:"pixel_offset"`
	AtBottom        bool    `json:"at_bottom"`
	UpdatedAt       int64   `json:"updated_at"`
}

// GetChatScrollState returns the persisted scroll state for chatID, or (nil, nil) when absent.
func (d *Database) GetChatScrollState(chatID string) (*ChatScrollState, error) {
	d.mu.Lock()
	defer d.mu.Unlock()

	var s ChatScrollState
	var atBottom int
	err := d.conn.QueryRow(`
		SELECT chat_id, anchor_message_id, pixel_offset, at_bottom, updated_at
		FROM chat_scroll_state WHERE chat_id = ?`,
		chatID,
	).Scan(&s.ChatID, &s.AnchorMessageID, &s.PixelOffset, &atBottom, &s.UpdatedAt)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	s.AtBottom = atBottom != 0
	return &s, nil
}

// UpsertChatScrollState inserts or updates the scroll state for state.ChatID.
func (d *Database) UpsertChatScrollState(state ChatScrollState) error {
	d.mu.Lock()
	defer d.mu.Unlock()

	if state.UpdatedAt <= 0 {
		state.UpdatedAt = time.Now().UnixMilli()
	}
	atBottom := 0
	if state.AtBottom {
		atBottom = 1
	}
	_, err := d.conn.Exec(`
		INSERT INTO chat_scroll_state (chat_id, anchor_message_id, pixel_offset, at_bottom, updated_at)
		VALUES (?, ?, ?, ?, ?)
		ON CONFLICT(chat_id) DO UPDATE SET
			anchor_message_id = excluded.anchor_message_id,
			pixel_offset = excluded.pixel_offset,
			at_bottom = excluded.at_bottom,
			updated_at = excluded.updated_at`,
		state.ChatID,
		state.AnchorMessageID,
		state.PixelOffset,
		atBottom,
		state.UpdatedAt,
	)
	return err
}
