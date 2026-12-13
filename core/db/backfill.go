package db

import (
	"database/sql"
	"errors"

	"github.com/mkkurisu/NekoParse/core/models"
)

// ChatMP4Entry pairs an MP4/M4V filename with its current media_type in SQLite.
type ChatMP4Entry struct {
	Filename  string
	MediaType models.MediaType
}

// GetMeta retrieves a persisted key-value entry from app_meta.
func (d *Database) GetMeta(key string) (string, bool, error) {
	d.mu.Lock()
	defer d.mu.Unlock()

	var val string
	err := d.conn.QueryRow(`SELECT value FROM app_meta WHERE key = ?`, key).Scan(&val)
	if errors.Is(err, sql.ErrNoRows) {
		return "", false, nil
	}
	if err != nil {
		return "", false, err
	}
	return val, true, nil
}

// SetMeta inserts or updates a key-value entry in app_meta.
func (d *Database) SetMeta(key, value string) error {
	d.mu.Lock()
	defer d.mu.Unlock()

	_, err := d.conn.Exec(
		`INSERT INTO app_meta(key, value) VALUES (?, ?)
		 ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
		key, value,
	)
	return err
}

// ListChatMP4Media returns distinct .mp4/.m4v filenames currently typed as video or gif.
func (d *Database) ListChatMP4Media(chatID string) ([]ChatMP4Entry, error) {
	d.mu.Lock()
	defer d.mu.Unlock()

	rows, err := d.conn.Query(`
		SELECT DISTINCT media_filename, media_type
		FROM messages
		WHERE chat_id = ? AND media_type IN ('video', 'gif') AND media_filename IS NOT NULL
			AND (LOWER(media_filename) LIKE '%.mp4' OR LOWER(media_filename) LIKE '%.m4v')`,
		chatID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []ChatMP4Entry
	for rows.Next() {
		var name, mtRaw string
		if err := rows.Scan(&name, &mtRaw); err != nil {
			return nil, err
		}
		if mt, ok := models.ParseMediaType(mtRaw); ok {
			out = append(out, ChatMP4Entry{Filename: name, MediaType: mt})
		}
	}
	return out, rows.Err()
}

// ReclassifyMediaFiles updates video<->gif media_type assignments for a chat in one transaction.
func (d *Database) ReclassifyMediaFiles(chatID string, toGIF, toVideo []string) (int64, error) {
	if len(toGIF) == 0 && len(toVideo) == 0 {
		return 0, nil
	}

	d.mu.Lock()
	defer d.mu.Unlock()

	tx, err := d.conn.Begin()
	if err != nil {
		return 0, err
	}
	defer func() {
		_ = tx.Rollback()
	}()

	var updated int64
	if err := applyMediaReclass(tx, chatID, "gif", "video", toGIF, &updated); err != nil {
		return 0, err
	}
	if err := applyMediaReclass(tx, chatID, "video", "gif", toVideo, &updated); err != nil {
		return 0, err
	}
	if err := tx.Commit(); err != nil {
		return 0, err
	}
	return updated, nil
}

func applyMediaReclass(tx *sql.Tx, chatID, targetType, sourceType string, filenames []string, updated *int64) error {
	if len(filenames) == 0 {
		return nil
	}
	stmt, err := tx.Prepare(`UPDATE messages SET media_type = ? WHERE chat_id = ? AND media_type = ? AND media_filename = ?`)
	if err != nil {
		return err
	}
	defer stmt.Close()

	for _, name := range filenames {
		res, err := stmt.Exec(targetType, chatID, sourceType, name)
		if err != nil {
			return err
		}
		if n, err := res.RowsAffected(); err == nil {
			*updated += n
		}
	}
	return nil
}
