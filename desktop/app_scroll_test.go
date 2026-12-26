package main

import (
	"math"
	"path/filepath"
	"testing"

	"github.com/mkkurisu/NekoParse/core/db"
	"github.com/mkkurisu/NekoParse/core/models"
)

func openTestAppWithChat(t *testing.T, chatID string) (*App, string) {
	t.Helper()
	tmp := t.TempDir()
	database, err := db.Open(filepath.Join(tmp, "app.db"))
	if err != nil {
		t.Fatalf("db.Open: %v", err)
	}
	t.Cleanup(func() { _ = database.Close() })

	mediaDir := filepath.Join(tmp, "chats", chatID)
	bw, err := database.BeginBulkImport(chatID, "Test Chat", mediaDir, 1700000000000)
	if err != nil {
		t.Fatalf("BeginBulkImport: %v", err)
	}
	if err := bw.WriteMessage(models.ParsedMessage{
		TimestampMs: 1000,
		DateKey:     "2026-06-04",
		Sender:      "Alice",
		HasSender:   true,
		Body:        "hello",
	}); err != nil {
		t.Fatalf("WriteMessage: %v", err)
	}
	if _, err := bw.Finish(); err != nil {
		t.Fatalf("Finish: %v", err)
	}

	app := NewApp(false)
	app.db = database
	return app, chatID
}

func TestAppScrollStateNilDB(t *testing.T) {
	app := NewApp(false)
	if _, err := app.GetChatScrollState("chat-1"); err == nil {
		t.Fatal("expected error for nil DB on GetChatScrollState")
	}
	if err := app.SaveChatScrollState("chat-1", 1, 0, true); err == nil {
		t.Fatal("expected error for nil DB on SaveChatScrollState")
	}
}

func TestAppScrollStateValidationAndRoundTrip(t *testing.T) {
	app, chatID := openTestAppWithChat(t, "chat-1")

	if _, err := app.GetChatScrollState("   "); err == nil {
		t.Fatal("expected error for blank chatID on GetChatScrollState")
	}
	if err := app.SaveChatScrollState("", 1, 0, false); err == nil {
		t.Fatal("expected error for empty chatID on SaveChatScrollState")
	}
	if err := app.SaveChatScrollState(chatID, -1, 0, false); err == nil {
		t.Fatal("expected error for negative anchorMessageID")
	}

	// NaN and Inf offsets sanitize cleanly to 0.
	if err := app.SaveChatScrollState(chatID, 1, math.NaN(), false); err != nil {
		t.Fatalf("SaveChatScrollState NaN: %v", err)
	}
	got, err := app.GetChatScrollState(chatID)
	if err != nil || got == nil || got.PixelOffset != 0 {
		t.Fatalf("expected sanitized PixelOffset=0 for NaN, got (%+v, %v)", got, err)
	}

	if err := app.SaveChatScrollState(chatID, 1, math.Inf(1), true); err != nil {
		t.Fatalf("SaveChatScrollState +Inf: %v", err)
	}
	got, err = app.GetChatScrollState(chatID)
	if err != nil || got == nil || got.PixelOffset != 0 || !got.AtBottom {
		t.Fatalf("expected sanitized PixelOffset=0 AtBottom=true for +Inf, got (%+v, %v)", got, err)
	}

	// Normal round-trip.
	if err := app.SaveChatScrollState(chatID, 1, -22.5, false); err != nil {
		t.Fatalf("SaveChatScrollState normal: %v", err)
	}
	got, err = app.GetChatScrollState(chatID)
	if err != nil || got == nil {
		t.Fatalf("GetChatScrollState normal: (%+v, %v)", got, err)
	}
	if got.ChatID != chatID || got.AnchorMessageID != 1 || got.PixelOffset != -22.5 || got.AtBottom {
		t.Fatalf("unexpected state: %+v", *got)
	}
}
