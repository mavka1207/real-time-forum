package main

import "github.com/gorilla/websocket"

// Models for JSON responses and requests
type User struct {
	ID         string `json:"id"` // Nickname (e.g., "john123")
	Email      string `json:"email"`
	Firstname  string `json:"firstname"`
	Secondname string `json:"secondname"`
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
}

type ErrorResponse struct {
	Error string `json:"error"`
}

type Client struct {
	Conn *websocket.Conn
	Id string
}
