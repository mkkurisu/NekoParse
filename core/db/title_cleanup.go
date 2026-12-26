package db

import (
	"database/sql"
	"errors"
	"strings"

	"github.com/mkkurisu/NekoParse/core/parser"
)

const chatTitlesCleanMetaKey = "chat_titles_clean_v1"

// CleanChatTitle strips invisible bidi marks, collapses repeated spaces,
// and trims localized WhatsApp export title prefixes/suffixes.
func CleanChatTitle(raw string) string {
	s := parser.StripBidiAndReplacement(raw)
	s = strings.ReplaceAll(s, "\u202f", " ")
	s = strings.ReplaceAll(s, "\u00a0", " ")
	s = strings.Join(strings.Fields(s), " ")
	if s == "" {
		return ""
	}
	lower := strings.ToLower(s)
	for _, prefix := range []string{
		"whatsapp chat with ",
		"whatsapp chat - ",
		"whatsapp sohbet - ",
		"whatsapp-chat mit ",
	} {
		if strings.HasPrefix(lower, prefix) {
			s = strings.TrimSpace(s[len(prefix):])
			lower = strings.ToLower(s)
			break
		}
	}
	for _, suffix := range []string{" ile whatsapp sohbeti"} {
		if strings.HasSuffix(lower, suffix) && len(s) >= len(suffix) {
			s = strings.TrimSpace(s[:len(s)-len(suffix)])
			break
		}
	}
	return strings.Join(strings.Fields(s), " ")
}

func (d *Database) normalizeLegacyChatTitles() error {
	var val string
	err := d.conn.QueryRow(`SELECT value FROM app_meta WHERE key = ?`, chatTitlesCleanMetaKey).Scan(&val)
	if err == nil && val == "1" {
		return nil
	}
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return err
	}

	tx, err := d.conn.Begin()
	if err != nil {
		return err
	}
	defer func() {
		_ = tx.Rollback()
	}()

	rows, err := tx.Query(`SELECT id, title FROM chats`)
	if err != nil {
		return err
	}
	type chatTitleRow struct {
		id    string
		title string
	}
	var updates []chatTitleRow
	for rows.Next() {
		var id, title string
		if err := rows.Scan(&id, &title); err != nil {
			_ = rows.Close()
			return err
		}
		if cleaned := CleanChatTitle(title); cleaned != "" && cleaned != title {
			updates = append(updates, chatTitleRow{id: id, title: cleaned})
		}
	}
	if err := rows.Err(); err != nil {
		_ = rows.Close()
		return err
	}
	_ = rows.Close()

	for _, u := range updates {
		if _, err := tx.Exec(`UPDATE chats SET title = ? WHERE id = ?`, u.title, u.id); err != nil {
			return err
		}
	}
	if _, err := tx.Exec(
		`INSERT INTO app_meta(key, value) VALUES (?, '1')
		 ON CONFLICT(key) DO UPDATE SET value = '1'`,
		chatTitlesCleanMetaKey,
	); err != nil {
		return err
	}
	return tx.Commit()
}
