package server

import (
	"log"
	"sync"

	"github.com/gorilla/websocket"
)

type client struct {
	conn *websocket.Conn
	send chan []byte
}

// Hub manages all active WebSocket connections and broadcasts messages.
type Hub struct {
	mu      sync.RWMutex
	clients map[*client]bool
	broadcast chan []byte

	// Snapshot for new clients (last prices + recent signals)
	snapshotMu sync.RWMutex
	snapshot   []byte
}

func NewHub() *Hub {
	return &Hub{
		clients:   make(map[*client]bool),
		broadcast: make(chan []byte, 256),
	}
}

// Broadcast sends data to all connected clients. Safe to call from any goroutine.
func (h *Hub) Broadcast(data []byte) {
	select {
	case h.broadcast <- data:
	default:
		// Drop if buffer full (backpressure)
	}
}

// SetSnapshot stores the latest snapshot to send to newly-connected clients.
func (h *Hub) SetSnapshot(data []byte) {
	h.snapshotMu.Lock()
	defer h.snapshotMu.Unlock()
	h.snapshot = data
}

// Run is the hub's main event loop. Must be called in a goroutine.
func (h *Hub) Run() {
	for msg := range h.broadcast {
		h.mu.RLock()
		for c := range h.clients {
			select {
			case c.send <- msg:
			default:
				// Slow client: disconnect
				go h.remove(c)
			}
		}
		h.mu.RUnlock()
	}
}

func (h *Hub) register(c *client) {
	h.mu.Lock()
	h.clients[c] = true
	h.mu.Unlock()

	// Send snapshot to new client
	h.snapshotMu.RLock()
	snap := h.snapshot
	h.snapshotMu.RUnlock()
	if snap != nil {
		select {
		case c.send <- snap:
		default:
		}
	}

	log.Printf("Client connected, total: %d", h.count())
}

func (h *Hub) remove(c *client) {
	h.mu.Lock()
	if _, ok := h.clients[c]; ok {
		delete(h.clients, c)
		close(c.send)
	}
	h.mu.Unlock()
	log.Printf("Client disconnected, total: %d", h.count())
}

func (h *Hub) count() int {
	h.mu.RLock()
	defer h.mu.RUnlock()
	return len(h.clients)
}
