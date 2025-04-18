// websocket.go
package main

import (
	"log"
	"net/http"
	"sync"
	"time"

	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	CheckOrigin:     func(r *http.Request) bool { return true },
}

// Clients stores connected WebSocket clients with mutex for thread safety
type Clients struct {
	clients map[*Client]bool
	mutex   sync.RWMutex
}

var clients = &Clients{
	clients: make(map[*Client]bool),
	mutex:   sync.RWMutex{},
}

// Broadcast channel for messages
var broadcast = make(chan WebSocketMessage, 100)

// OnlineUsers tracks online status
var onlineUsers = struct {
	sync.RWMutex
	users map[string]bool
}{users: make(map[string]bool)}

// handleConnections manages WebSocket connections
func handleConnections(w http.ResponseWriter, r *http.Request) {
	userID, ok := authenticate(w, r)
	if !ok {
		log.Println("WebSocket authentication failed")
		return
	}

	ws, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Printf("WebSocket upgrade error: %v", err)
		return
	}

	client := &Client{
		Conn: ws,
		ID:   userID,
		Send: make(chan WebSocketMessage, 100),
	}

	// Register client
	clients.mutex.Lock()
	clients.clients[client] = true
	clients.mutex.Unlock()

	// Update online status
	onlineUsers.Lock()
	onlineUsers.users[userID] = true
	onlineUsers.Unlock()

	// Update user status in DB
	_, err = db.Exec("UPDATE users SET is_online = 1 WHERE id = ?", userID)
	if err != nil {
		logError(err)
	}

	// Broadcast user online status
	broadcast <- WebSocketMessage{
		Type:   "user_status",
		UserID: userID,
		Online: true,
	}

	defer func() {
		// Unregister client
		clients.mutex.Lock()
		delete(clients.clients, client)
		clients.mutex.Unlock()

		// Update online status
		onlineUsers.Lock()
		delete(onlineUsers.users, userID)
		onlineUsers.Unlock()

		// Update DB
		_, err = db.Exec("UPDATE users SET is_online = 0 WHERE id = ?", userID)
		if err != nil {
			logError(err)
		}

		// Broadcast user offline status
		broadcast <- WebSocketMessage{
			Type:   "user_status",
			UserID: userID,
			Online: false,
		}

		ws.Close()
	}()

	// Start client message handler
	go func() {
		for msg := range client.Send {
			clients.mutex.RLock()
			if _, ok := clients.clients[client]; !ok {
				clients.mutex.RUnlock()
				return
			}
			clients.mutex.RUnlock()

			err := client.Conn.WriteJSON(msg)
			if err != nil {
				log.Printf("WebSocket write error: %v", err)
				return
			}
		}
	}()

	for {
		var msg WebSocketMessage
		err := ws.ReadJSON(&msg)
		if err != nil {
			log.Printf("WebSocket read error: %v", err)
			break
		}

		msg.SenderID = userID
		msg.Timestamp = time.Now().Format(time.RFC3339)

		if msg.Type == "message" && msg.ReceiverID != "" && msg.Content != "" {
			// Save message to DB
			var mutex sync.Mutex
			mutex.Lock()
			res, err := db.Exec(`
                INSERT INTO messages (sender_id, receiver_id, content, timestamp, is_read)
                VALUES (?, ?, ?, ?, 0)`,
				msg.SenderID, msg.ReceiverID, msg.Content, msg.Timestamp)
			if err != nil {
				logError(err)
				mutex.Unlock()
				continue
			}
			lastMsgID, _ := res.LastInsertId()

			// Update last_messages table
			user1, user2 := msg.SenderID, msg.ReceiverID
			if user1 > user2 {
				user1, user2 = user2, user1
			}
			_, err = db.Exec(`
                INSERT OR REPLACE INTO last_messages (user1_id, user2_id, last_message_id, last_message_time)
                VALUES (?, ?, ?, ?)`,
				user1, user2, lastMsgID, msg.Timestamp)
			if err != nil {
				logError(err)
			}
			mutex.Unlock()

			// Broadcast message
			broadcast <- msg
		} else if msg.Type == "typing" && msg.ReceiverID != "" {
			broadcast <- msg
		}
	}
}

// handleMessages broadcasts messages to relevant clients
func handleWSMessages() {
	for msg := range broadcast {
		clients.mutex.RLock()
		for client := range clients.clients {
			if (msg.Type == "message" || msg.Type == "typing") &&
				(client.ID == msg.ReceiverID || client.ID == msg.SenderID) {
				select {
				case client.Send <- msg:
				default:
					log.Println("Client buffer full, dropping message")
				}
			} else if msg.Type == "user_status" {
				select {
				case client.Send <- msg:
				default:
					log.Println("Client buffer full, dropping user status")
				}
			}
		}
		clients.mutex.RUnlock()
	}
}
