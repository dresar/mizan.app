package hub

import (
	"sync"

	"github.com/gofiber/contrib/websocket"
)

type client struct {
	conn *websocket.Conn
	send chan []byte
}

func (c *client) writePump(h *Hub) {
	defer func() {
		h.Unregister(c.conn)
	}()
	for msg := range c.send {
		if err := c.conn.WriteMessage(websocket.TextMessage, msg); err != nil {
			return
		}
	}
}

type registerReq struct {
	conn    *websocket.Conn
	welcome []byte
	done    chan struct{}
}

type Hub struct {
	clients    map[*websocket.Conn]*client
	broadcast  chan []byte
	register   chan registerReq
	unregister chan *websocket.Conn
	mutex      sync.RWMutex
}

func NewHub() *Hub {
	return &Hub{
		clients:    make(map[*websocket.Conn]*client),
		broadcast:  make(chan []byte, 256),
		register:   make(chan registerReq),
		unregister: make(chan *websocket.Conn),
	}
}

func (h *Hub) Run() {
	for {
		select {
		case req := <-h.register:
			cl := &client{
				conn: req.conn,
				send: make(chan []byte, 64),
			}
			if len(req.welcome) > 0 {
				cl.send <- req.welcome
			}
			h.mutex.Lock()
			h.clients[req.conn] = cl
			h.mutex.Unlock()
			go cl.writePump(h)
			if req.done != nil {
				close(req.done)
			}

		case conn := <-h.unregister:
			h.mutex.Lock()
			if cl, ok := h.clients[conn]; ok {
				delete(h.clients, conn)
				close(cl.send)
				_ = conn.Close()
			}
			h.mutex.Unlock()

		case message := <-h.broadcast:
			h.mutex.RLock()
			for _, cl := range h.clients {
				select {
				case cl.send <- message:
				default:
					go h.Unregister(cl.conn)
				}
			}
			h.mutex.RUnlock()
		}
	}
}

func (h *Hub) BroadcastMessage(msg []byte) {
	select {
	case h.broadcast <- msg:
	default:
	}
}

func (h *Hub) ClientCount() int {
	h.mutex.RLock()
	defer h.mutex.RUnlock()
	return len(h.clients)
}

func (h *Hub) Register(conn *websocket.Conn) {
	h.RegisterWithWelcome(conn, nil)
}

func (h *Hub) RegisterWithWelcome(conn *websocket.Conn, welcome []byte) {
	done := make(chan struct{})
	h.register <- registerReq{
		conn:    conn,
		welcome: welcome,
		done:    done,
	}
	<-done
}

func (h *Hub) Unregister(conn *websocket.Conn) {
	h.unregister <- conn
}
