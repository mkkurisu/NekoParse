package db

import (
	"os"
	"path/filepath"
	"testing"
)

func TestChatScrollStatePersistence(t *testing.T) {
	tmp := t.TempDir()
	dbPath := filepath.Join(tmp, "scroll.db")
	managedRoot := filepath.Join(tmp, "chats")
	chatADir := filepath.Join(managedRoot, "chat-a")
	chatBDir := filepath.Join(managedRoot, "chat-b")
	if err := os.MkdirAll(chatADir, 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(chatBDir, 0o755); err != nil {
		t.Fatal(err)
	}

	d, err := Open(dbPath)
	if err != nil {
		t.Fatalf("Open: %v", err)
	}
	seedTestChat(t, d, "chat-a", chatADir)
	seedTestChat(t, d, "chat-b", chatBDir)

	// Missing row returns (nil, nil).
	got, err := d.GetChatScrollState("chat-a")
	if err != nil || got != nil {
		t.Fatalf("expected (nil, nil) for missing scroll state, got (%+v, %v)", got, err)
	}

	// Insert round-trip.
	first := ChatScrollState{
		ChatID:          "chat-a",
		AnchorMessageID: 3,
		PixelOffset:     -14.5,
		AtBottom:        false,
		UpdatedAt:       1700000000100,
	}
	if err := d.UpsertChatScrollState(first); err != nil {
		t.Fatalf("UpsertChatScrollState insert: %v", err)
	}
	got, err = d.GetChatScrollState("chat-a")
	if err != nil || got == nil {
		t.Fatalf("GetChatScrollState after insert: (%+v, %v)", got, err)
	}
	if *got != first {
		t.Fatalf("expected %+v, got %+v", first, *got)
	}

	// Update round-trip + default UpdatedAt when <= 0.
	updated := ChatScrollState{
		ChatID:          "chat-a",
		AnchorMessageID: 6,
		PixelOffset:     8.25,
		AtBottom:        true,
		UpdatedAt:       0,
	}
	if err := d.UpsertChatScrollState(updated); err != nil {
		t.Fatalf("UpsertChatScrollState update: %v", err)
	}
	got, err = d.GetChatScrollState("chat-a")
	if err != nil || got == nil {
		t.Fatalf("GetChatScrollState after update: (%+v, %v)", got, err)
	}
	if got.AnchorMessageID != 6 || got.PixelOffset != 8.25 || !got.AtBottom || got.UpdatedAt <= 0 {
		t.Fatalf("unexpected updated state: %+v", *got)
	}

	// Per-chat isolation.
	stateB := ChatScrollState{
		ChatID:          "chat-b",
		AnchorMessageID: 2,
		PixelOffset:     -4,
		AtBottom:        false,
		UpdatedAt:       1700000000200,
	}
	if err := d.UpsertChatScrollState(stateB); err != nil {
		t.Fatalf("UpsertChatScrollState chat-b: %v", err)
	}
	gotA, err := d.GetChatScrollState("chat-a")
	if err != nil || gotA == nil || gotA.AnchorMessageID != 6 {
		t.Fatalf("chat-a state corrupted: (%+v, %v)", gotA, err)
	}
	gotB, err := d.GetChatScrollState("chat-b")
	if err != nil || gotB == nil || *gotB != stateB {
		t.Fatalf("chat-b expected %+v, got (%+v, %v)", stateB, gotB, err)
	}

	// DeleteChat cleans up chat-a without touching chat-b.
	if err := d.DeleteChat("chat-a", managedRoot); err != nil {
		t.Fatalf("DeleteChat: %v", err)
	}
	gotA, err = d.GetChatScrollState("chat-a")
	if err != nil || gotA != nil {
		t.Fatalf("expected chat-a scroll state deleted, got (%+v, %v)", gotA, err)
	}
	gotB, err = d.GetChatScrollState("chat-b")
	if err != nil || gotB == nil || *gotB != stateB {
		t.Fatalf("chat-b state should survive chat-a delete, got (%+v, %v)", gotB, err)
	}

	if err := d.Close(); err != nil {
		t.Fatalf("Close: %v", err)
	}

	// Re-opening an existing database is idempotent and preserves scroll state.
	reopened, err := Open(dbPath)
	if err != nil {
		t.Fatalf("re-Open: %v", err)
	}
	defer reopened.Close()

	gotB, err = reopened.GetChatScrollState("chat-b")
	if err != nil || gotB == nil || *gotB != stateB {
		t.Fatalf("chat-b state lost across reopen, got (%+v, %v)", gotB, err)
	}
}
