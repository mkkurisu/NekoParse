package db

import (
	"database/sql"
	"errors"
	"fmt"

	"github.com/mkkurisu/NekoParse/core/models"
)

// ListAvailableDates returns message counts grouped by YYYY-MM-DD ascending.
func (d *Database) ListAvailableDates(chatID string) ([]models.DateCount, error) {
	d.mu.Lock()
	defer d.mu.Unlock()

	rows, err := d.conn.Query(`
		SELECT date_key, MIN(seq_id), COUNT(*)
		FROM messages WHERE chat_id = ?
		GROUP BY date_key ORDER BY date_key ASC`, chatID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := make([]models.DateCount, 0)
	for rows.Next() {
		var dc models.DateCount
		if err := rows.Scan(&dc.DateKey, &dc.FirstSeqID, &dc.Count); err != nil {
			return nil, err
		}
		out = append(out, dc)
	}
	return out, rows.Err()
}

// GetFirstSeqForDate returns the first seq_id matching a YYYY-MM-DD date_key.
func (d *Database) GetFirstSeqForDate(chatID, dateKey string) (*int64, error) {
	d.mu.Lock()
	defer d.mu.Unlock()

	var seq int64
	err := d.conn.QueryRow(
		`SELECT seq_id FROM messages WHERE chat_id = ? AND date_key = ? ORDER BY seq_id ASC LIMIT 1`,
		chatID, dateKey,
	).Scan(&seq)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &seq, nil
}

// ToggleStar flips is_starred for a message and returns the new state.
func (d *Database) ToggleStar(messageID int64) (bool, error) {
	d.mu.Lock()
	defer d.mu.Unlock()

	var starred int
	err := d.conn.QueryRow(
		`UPDATE messages SET is_starred = 1 - is_starred WHERE id = ? RETURNING is_starred`,
		messageID,
	).Scan(&starred)
	if errors.Is(err, sql.ErrNoRows) {
		return false, fmt.Errorf("message %d: %w", messageID, ErrNotFound)
	}
	if err != nil {
		return false, err
	}
	return starred != 0, nil
}

// ListStarredMessages returns starred messages newest first.
func (d *Database) ListStarredMessages(chatID string, limit, offset int) ([]models.MessageRecord, error) {
	d.mu.Lock()
	defer d.mu.Unlock()

	if limit <= 0 {
		limit = 50
	}
	return d.queryMessages(
		msgSelectSQL+` WHERE m.chat_id = ? AND m.is_starred = 1 ORDER BY m.seq_id DESC LIMIT ? OFFSET ?`,
		chatID, limit, max(offset, 0),
	)
}

// ListMediaGallery returns paginated media filtered by optional GalleryCategory and senderID (0 = all).
func (d *Database) ListMediaGallery(chatID string, category *models.GalleryCategory, senderID int64, limit, offset int) (models.GalleryPage, error) {
	d.mu.Lock()
	defer d.mu.Unlock()

	if limit <= 0 {
		limit = 48
	}
	offset = max(offset, 0)

	wherePlain := "chat_id = ? AND media_filename IS NOT NULL"
	argsPlain := []any{chatID}
	whereJoined := "m.chat_id = ? AND m.media_filename IS NOT NULL"
	argsJoined := []any{chatID}

	if senderID > 0 {
		wherePlain += " AND sender_id = ?"
		argsPlain = append(argsPlain, senderID)
		whereJoined += " AND m.sender_id = ?"
		argsJoined = append(argsJoined, senderID)
	}

	var total int64
	var items []models.MessageRecord
	var err error

	switch {
	case category != nil && *category == models.MediaSticker:
		err = d.conn.QueryRow(
			`SELECT COUNT(DISTINCT media_filename) FROM messages WHERE `+wherePlain+` AND media_type = 'sticker'`,
			argsPlain...,
		).Scan(&total)
		if err == nil {
			subWhere := wherePlain + ` AND media_type = 'sticker'`
			qArgs := append([]any{}, argsPlain...)
			qArgs = append(qArgs, limit, offset)
			items, err = d.queryMessages(msgSelectSQL+`
				WHERE m.id IN (
					SELECT MAX(id) FROM messages
					WHERE `+subWhere+`
					GROUP BY media_filename
				) ORDER BY m.seq_id DESC LIMIT ? OFFSET ?`, qArgs...)
		}
	case category != nil:
		cArgs := append(append([]any{}, argsPlain...), string(*category))
		err = d.conn.QueryRow(
			`SELECT COUNT(*) FROM messages WHERE `+wherePlain+` AND media_type = ?`,
			cArgs...,
		).Scan(&total)
		if err == nil {
			qArgs := append(append([]any{}, argsJoined...), string(*category), limit, offset)
			items, err = d.queryMessages(
				msgSelectSQL+` WHERE `+whereJoined+` AND m.media_type = ? ORDER BY m.seq_id DESC LIMIT ? OFFSET ?`,
				qArgs...,
			)
		}
	default:
		err = d.conn.QueryRow(
			`SELECT COUNT(*) FROM messages WHERE `+wherePlain,
			argsPlain...,
		).Scan(&total)
		if err == nil {
			qArgs := append(append([]any{}, argsJoined...), limit, offset)
			items, err = d.queryMessages(
				msgSelectSQL+` WHERE `+whereJoined+` ORDER BY m.seq_id DESC LIMIT ? OFFSET ?`,
				qArgs...,
			)
		}
	}
	if err != nil {
		return models.GalleryPage{}, err
	}

	return models.GalleryPage{
		Items:   items,
		Total:   total,
		HasMore: int64(offset+len(items)) < total,
	}, nil
}

// ListMediaSenders returns senders who have media in the chat (optionally scoped to category), sorted by media count descending.
func (d *Database) ListMediaSenders(chatID string, category *models.GalleryCategory) ([]models.MediaSenderCount, error) {
	d.mu.Lock()
	defer d.mu.Unlock()

	var query string
	args := []any{chatID}
	switch {
	case category != nil && *category == models.MediaSticker:
		query = `
			SELECT p.id, p.name, COUNT(DISTINCT m.media_filename) AS cnt
			FROM messages m
			JOIN participants p ON p.id = m.sender_id
			WHERE m.chat_id = ? AND m.media_filename IS NOT NULL AND m.media_type = 'sticker'
			GROUP BY p.id, p.name
			HAVING cnt > 0
			ORDER BY cnt DESC, p.name ASC`
	case category != nil:
		args = append(args, string(*category))
		query = `
			SELECT p.id, p.name, COUNT(*) AS cnt
			FROM messages m
			JOIN participants p ON p.id = m.sender_id
			WHERE m.chat_id = ? AND m.media_filename IS NOT NULL AND m.media_type = ?
			GROUP BY p.id, p.name
			HAVING cnt > 0
			ORDER BY cnt DESC, p.name ASC`
	default:
		query = `
			SELECT p.id, p.name, COUNT(*) AS cnt
			FROM messages m
			JOIN participants p ON p.id = m.sender_id
			WHERE m.chat_id = ? AND m.media_filename IS NOT NULL
			GROUP BY p.id, p.name
			HAVING cnt > 0
			ORDER BY cnt DESC, p.name ASC`
	}

	rows, err := d.conn.Query(query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := make([]models.MediaSenderCount, 0)
	for rows.Next() {
		var item models.MediaSenderCount
		if err := rows.Scan(&item.ID, &item.Name, &item.MediaCount); err != nil {
			return nil, err
		}
		out = append(out, item)
	}
	return out, rows.Err()
}
