package hub

import (
	"testing"
	"time"
)

func TestHubBroadcastNonBlocking(t *testing.T) {
	h := NewHub()
	go h.Run()

	if h.ClientCount() != 0 {
		t.Fatalf("expected 0 initial clients, got %d", h.ClientCount())
	}

	done := make(chan struct{})
	go func() {
		for i := 0; i < 300; i++ {
			h.BroadcastMessage([]byte(`{"ping":true}`))
		}
		close(done)
	}()

	select {
	case <-done:
	case <-time.After(2 * time.Second):
		t.Fatal("BroadcastMessage blocked unexpectedly")
	}
}
