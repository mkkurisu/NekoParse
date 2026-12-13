package db

// ListChatVideoMP4Filenames returns distinct .mp4/.m4v filenames currently typed as video.
func (d *Database) ListChatVideoMP4Filenames(chatID string) ([]string, error) {
	d.mu.Lock()
	defer d.mu.Unlock()

	rows, err := d.conn.Query(`
		SELECT DISTINCT media_filename
		FROM messages
		WHERE chat_id = ? AND media_type = 'video' AND media_filename IS NOT NULL
			AND (LOWER(media_filename) LIKE '%.mp4' OR LOWER(media_filename) LIKE '%.m4v')`,
		chatID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var out []string
	for rows.Next() {
		var name string
		if err := rows.Scan(&name); err != nil {
			return nil, err
		}
		out = append(out, name)
	}
	return out, rows.Err()
}

// PromoteMediaFilesToGIF updates video records matching filenames to media_type = 'gif' in one transaction.
func (d *Database) PromoteMediaFilesToGIF(chatID string, filenames []string) (int64, error) {
	if len(filenames) == 0 {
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

	stmt, err := tx.Prepare(`UPDATE messages SET media_type = 'gif' WHERE chat_id = ? AND media_type = 'video' AND media_filename = ?`)
	if err != nil {
		return 0, err
	}
	defer stmt.Close()

	var updated int64
	for _, name := range filenames {
		res, err := stmt.Exec(chatID, name)
		if err != nil {
			return 0, err
		}
		n, err := res.RowsAffected()
		if err == nil {
			updated += n
		}
	}
	if err := tx.Commit(); err != nil {
		return 0, err
	}
	return updated, nil
}
