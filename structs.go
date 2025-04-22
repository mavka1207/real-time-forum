package main

import "github.com/gorilla/websocket"

// Models for JSON responses and requests
type User struct {
	ID         string `json:"id"` // Nickname (e.g., "user01")
	Email      string `json:"email"`
	Firstname  string `json:"firstname"`
	Secondname string `json:"secondname"`
	Isonline   string `json:"is_online"`
}

type Post struct {
	ID         int        `json:"id"`
	AuthorID   string     `json:"author_id"` // Nickname
	Title      string     `json:"title"`
	Content    string     `json:"content"`
	CreatedAt  string     `json:"created_at"`
	ParentID   int        `json:"parent_id"`
	Categories []Category `json:"categories"`
}

type Category struct {
	ID   int    `json:"id"`
	Name string `json:"name"`
}

type LoginRequest struct {
	Identifier string `json:"identifier"` // Email or id (nickname)
	Password   string `json:"password"`
}

type RegisterRequest struct {
	ID         string `json:"id"` // Nickname
	Email      string `json:"email"`
	Password   string `json:"password"`
	Firstname  string `json:"firstname"`
	Secondname string `json:"secondname"`
	Age        int    `json:"age"`
	Gender     string `json:"gender"`
}

type PostRequest struct {
	Title       string `json:"title"`
	Content     string `json:"content"`
	ParentID    int    `json:"parent_id"`
	CategoryIDs []int  `json:"categories"`
}

type SessionResponse struct {
	SessionToken string `json:"session_token"`
	UserID       string `json:"user_id"`
}

type UserList struct {
	UserID       string `json:"user_id"`
}

type ErrorResponse struct {
	Error string `json:"error"`
}

// Message represents a chat message stored in the database
type Message struct {
	ID         int    `json:"id"`
	SenderID   string `json:"sender_id"`
	ReceiverID string `json:"receiver_id"`
	Content    string `json:"content"`
	Timestamp  string `json:"timestamp"`
	IsRead     bool   `json:"is_read"`
}

type UnreadMessage struct {
	ReceiverID string `json:"receiver_id"`
}

// WebSocketMessage represents messages sent over WebSocket
type WebSocketMessage struct {
	Type       string `json:"type"` // e.g., "message", "typing", "user_status"
	SenderID   string `json:"sender_id"`
	ReceiverID string `json:"receiver_id"`
	Content    string `json:"content,omitempty"`
	Timestamp  string `json:"timestamp,omitempty"`
	UserID     string `json:"user_id,omitempty"` // For user status updates
	Online     bool   `json:"online,omitempty"`
}

// Client represents a WebSocket client
type Client struct {
	Conn *websocket.Conn
	ID   string // UserID
	Send chan WebSocketMessage
}
