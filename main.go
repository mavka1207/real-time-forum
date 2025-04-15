package main

import (
	"database/sql"
	"encoding/json"
	"log"
	"net/http"
	"os"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
	_ "github.com/mattn/go-sqlite3"
	"golang.org/x/crypto/bcrypt"
)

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

const DEFAULT_CATEGORY = 1 // If no categories are selected use "General" (id=1) for new post

func main() {
	db = InitDB()
	defer db.Close()

	MakeTables()

	if len(os.Args) > 1 && os.Args[1] == "fill" {
		err := fillData(db)
		if err != nil {
			log.Fatalf("Error inserting test data: %v", err)
		}
	}

	// Set up router
	mux := http.NewServeMux()

	// Public endpoints
	mux.HandleFunc("/login", handleLogin)
	mux.HandleFunc("/register", handleRegister)

	// Protected endpoints
	mux.HandleFunc("/posts", handlePosts)
	mux.HandleFunc("/posts/", handlePostOrComments)
	mux.HandleFunc("/categories", handleCategories)
	mux.HandleFunc("/categories/", handlePostsByCategoryID)

	// Serve static files from the "static" directory
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		// Serve index.html for the root path
		if r.URL.Path == "/" {
			http.ServeFile(w, r, "static/index.html")
			return
		}
		// Serve other static files (e.g., styles.css, forum.js)
		http.FileServer(http.Dir("static")).ServeHTTP(w, r)
	})

	// Start server
	log.Println("Server starting on http://localhost:8080")
	if err := http.ListenAndServe(":8080", mux); err != nil {
		log.Fatal("Server failed to start:", err)
	}
}

// Authentication Handler
func handleLogin(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		sendError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	var req LoginRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		sendError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	var storedHash, userID string
	err := db.QueryRow(`
			SELECT id, password
			FROM users
			WHERE email = ? OR id = ?`,
		req.Identifier, req.Identifier).Scan(&userID, &storedHash)
	if err == sql.ErrNoRows {
		sendError(w, http.StatusUnauthorized, "Invalid email/id or password")
		return
	}
	if err != nil {
		logError(err)
		sendError(w, http.StatusInternalServerError, "Database error")
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(storedHash), []byte(req.Password)); err != nil {
		sendError(w, http.StatusUnauthorized, "Invalid email/id or password")
		return
	}

	sessionToken := generateSessionToken()
	expiresAt := time.Now().Add(24 * time.Hour)
	_, err = db.Exec(`
			INSERT INTO sessions (user_id, session_token, expires_at)
			VALUES (?, ?, ?)`,
		userID, sessionToken, expiresAt.Format(time.RFC3339))
	if err != nil {
		logError(err)
		sendError(w, http.StatusInternalServerError, "Failed to create session")
		return
	}

	sendJSON(w, http.StatusOK, SessionResponse{SessionToken: sessionToken})
}

// Registration Handler
func handleRegister(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		sendError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	var req RegisterRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		sendError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	// Validate inputs
	if req.ID == "" || req.Email == "" || req.Password == "" ||
		req.Firstname == "" || req.Secondname == "" || req.Age <= 0 || req.Gender == "" {
		sendError(w, http.StatusBadRequest, "All fields are required")
		return
	}

	// Validate id (nickname): 5+ chars, alphanumerical
	if len(req.ID) < 5 {
		sendError(w, http.StatusBadRequest, "ID (nickname) must be at least 5 characters")
		return
	}
	if !regexp.MustCompile(`^[a-zA-Z0-9]+$`).MatchString(req.ID) {
		sendError(w, http.StatusBadRequest, "ID (nickname) must be alphanumerical")
		return
	}

	// Check uniqueness of id (nickname) and email
	var count int
	err := db.QueryRow("SELECT COUNT(*) FROM users WHERE id = ?", req.ID).Scan(&count)
	if err != nil {
		logError(err)
		sendError(w, http.StatusInternalServerError, "Database error")
		return
	}
	if count > 0 {
		sendError(w, http.StatusBadRequest, "ID (nickname) already taken")
		return
	}

	err = db.QueryRow("SELECT COUNT(*) FROM users WHERE email = ?", req.Email).Scan(&count)
	if err != nil {
		logError(err)
		sendError(w, http.StatusInternalServerError, "Database error")
		return
	}
	if count > 0 {
		sendError(w, http.StatusBadRequest, "Email already registered")
		return
	}

	// Hash password
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		logError(err)
		sendError(w, http.StatusInternalServerError, "Failed to hash password")
		return
	}

	// Insert user with id as nickname
	_, err = db.Exec(`
			INSERT INTO users (id, email, password, firstname, secondname, age, gender)
			VALUES (?, ?, ?, ?, ?, ?, ?)`,
		req.ID, req.Email, string(hashedPassword),
		req.Firstname, req.Secondname, req.Age, req.Gender)
	if err != nil {
		logError(err)
		sendError(w, http.StatusInternalServerError, "Failed to create user")
		return
	}

	user := User{
		ID:         req.ID,
		Email:      req.Email,
		Firstname:  req.Firstname,
		Secondname: req.Secondname,
	}
	sendJSON(w, http.StatusCreated, user)
}

// Posts Handlers
func handlePosts(w http.ResponseWriter, r *http.Request) {
	if r.URL.Path != "/posts" {
		sendError(w, http.StatusNotFound, "Not found")
		return
	}

	userID, ok := authenticate(w, r)
	if !ok {
		return
	}

	if r.Method == http.MethodGet {
		rows, err := db.Query(`
                SELECT p.id, p.authorID, p.title, p.content, p.created_at, p.parent_id
                FROM posts p
                WHERE p.parent_id = 0
                ORDER BY p.created_at DESC`)
		if err != nil {
			logError(err)
			sendError(w, http.StatusInternalServerError, "Database error")
			return
		}
		defer rows.Close()

		var posts []Post
		for rows.Next() {
			var p Post
			if err := rows.Scan(&p.ID, &p.AuthorID, &p.Title, &p.Content, &p.CreatedAt, &p.ParentID); err != nil {
				logError(err)
				sendError(w, http.StatusInternalServerError, "Database error")
				return
			}
			p.Categories = getCategoriesForPost(p.ID)
			posts = append(posts, p)
		}
		sendJSON(w, http.StatusOK, posts)
		return
	}

	if r.Method == http.MethodPost {
		var req PostRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			sendError(w, http.StatusBadRequest, "Invalid request body")
			return
		}

		if req.Content == "" {
			sendError(w, http.StatusBadRequest, "Content is required")
			return
		}

		result, err := db.Exec(`
                INSERT INTO posts (authorID, title, content, parent_id)
                VALUES (?, ?, ?, ?)`,
			userID, req.Title, req.Content, req.ParentID)
		if err != nil {
			logError(err)
			sendError(w, http.StatusInternalServerError, "Failed to create post")
			return
		}

		postID, _ := result.LastInsertId()
		// Assign categories; use DEFAULT_CATEGORY if none provided
		categoryIDs := req.CategoryIDs
		if len(categoryIDs) == 0 {
			categoryIDs = []int{DEFAULT_CATEGORY} // Use General (id=1)
		}

		for _, catID := range categoryIDs {
			_, err = db.Exec(`
                    INSERT INTO posts_categories (post_id, category_id)
                    VALUES (?, ?)`,
				postID, catID)
			if err != nil {
				logError(err)
				// Continue to allow partial category assignment
			}
		}

		post := Post{
			ID:         int(postID),
			AuthorID:   userID,
			Title:      req.Title,
			Content:    req.Content,
			CreatedAt:  time.Now().Format(time.RFC3339),
			ParentID:   req.ParentID,
			Categories: getCategoriesForPost(int(postID)),
		}
		sendJSON(w, http.StatusCreated, post)
		return
	}

	sendError(w, http.StatusMethodNotAllowed, "Method not allowed")
}

func handlePostOrComments(w http.ResponseWriter, r *http.Request) {
	userID, ok := authenticate(w, r)
	if !ok {
		return
	}

	parts := strings.Split(strings.TrimPrefix(r.URL.Path, "/posts/"), "/")
	if len(parts) == 0 || parts[0] == "" {
		sendError(w, http.StatusBadRequest, "Invalid post ID")
		return
	}

	postID, err := strconv.Atoi(parts[0])
	if err != nil {
		sendError(w, http.StatusBadRequest, "Invalid post ID")
		return
	}

	// Check if the request is for comments
	if len(parts) > 1 && parts[1] == "comments" {
		if r.Method != http.MethodGet {
			sendError(w, http.StatusMethodNotAllowed, "Method not allowed")
			return
		}
		handleCommentsByPostID(w, r, postID)
		return
	}

	// Handle individual post requests (GET, PUT, DELETE)
	if len(parts) == 1 {
		handlePostByID(w, r, postID, userID)
		return
	}

	sendError(w, http.StatusNotFound, "Not found")
}

func handlePostByID(w http.ResponseWriter, r *http.Request, postID int, userID string) {
	if r.Method == http.MethodGet {
		var p Post
		err := db.QueryRow(`
				SELECT id, authorID, title, content, created_at, parent_id
				FROM posts
				WHERE id = ?`, postID).Scan(&p.ID, &p.AuthorID, &p.Title, &p.Content, &p.CreatedAt, &p.ParentID)
		if err == sql.ErrNoRows {
			sendError(w, http.StatusNotFound, "Post not found")
			return
		}
		if err != nil {
			logError(err)
			sendError(w, http.StatusInternalServerError, "Database error")
			return
		}
		p.Categories = getCategoriesForPost(p.ID)
		sendJSON(w, http.StatusOK, p)
		return
	}

	if r.Method == http.MethodPut {
		var authorID string
		err := db.QueryRow("SELECT authorID FROM posts WHERE id = ?", postID).Scan(&authorID)
		if err == sql.ErrNoRows {
			sendError(w, http.StatusNotFound, "Post not found")
			return
		}
		if err != nil {
			logError(err)
			sendError(w, http.StatusInternalServerError, "Database error")
			return
		}
		if authorID != userID {
			sendError(w, http.StatusForbidden, "Not authorized to edit this post")
			return
		}

		var req PostRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			sendError(w, http.StatusBadRequest, "Invalid request body")
			return
		}

		_, err = db.Exec(`
				UPDATE posts
				SET title = ?, content = ?
				WHERE id = ?`,
			req.Title, req.Content, postID)
		if err != nil {
			logError(err)
			sendError(w, http.StatusInternalServerError, "Failed to update post")
			return
		}

		// Update categories
		_, err = db.Exec("DELETE FROM posts_categories WHERE post_id = ?", postID)
		if err != nil {
			logError(err)
		}
		for _, catID := range req.CategoryIDs {
			_, err = db.Exec(`
					INSERT INTO posts_categories (post_id, category_id)
					VALUES (?, ?)`,
				postID, catID)
			if err != nil {
				logError(err)
			}
		}

		var p Post
		err = db.QueryRow(`
				SELECT id, authorID, title, content, created_at, parent_id
				FROM posts
				WHERE id = ?`, postID).Scan(&p.ID, &p.AuthorID, &p.Title, &p.Content, &p.CreatedAt, &p.ParentID)
		if err != nil {
			logError(err)
			sendError(w, http.StatusInternalServerError, "Database error")
			return
		}
		p.Categories = getCategoriesForPost(p.ID)
		sendJSON(w, http.StatusOK, p)
		return
	}

	if r.Method == http.MethodDelete {
		var authorID string
		err := db.QueryRow("SELECT authorID FROM posts WHERE id = ?", postID).Scan(&authorID)
		if err == sql.ErrNoRows {
			sendError(w, http.StatusNotFound, "Post not found")
			return
		}
		if err != nil {
			logError(err)
			sendError(w, http.StatusInternalServerError, "Database error")
			return
		}
		if authorID != userID {
			sendError(w, http.StatusForbidden, "Not authorized to delete this post")
			return
		}

		_, err = db.Exec("DELETE FROM posts WHERE id = ?", postID)
		if err != nil {
			logError(err)
			sendError(w, http.StatusInternalServerError, "Failed to delete post")
			return
		}
		w.WriteHeader(http.StatusNoContent)
		return
	}

	sendError(w, http.StatusMethodNotAllowed, "Method not allowed")
}

func handleCommentsByPostID(w http.ResponseWriter, r *http.Request, postID int) {
	var parentID int
	err := db.QueryRow("SELECT parent_id FROM posts WHERE id = ?", postID).Scan(&parentID)
	if err == sql.ErrNoRows {
		sendError(w, http.StatusNotFound, "Post not found")
		return
	}
	if err != nil {
		logError(err)
		sendError(w, http.StatusInternalServerError, "Database error")
		return
	}
	if parentID != 0 {
		sendError(w, http.StatusBadRequest, "Comments can only be fetched for top-level posts")
		return
	}

	rows, err := db.Query(`
			SELECT id, authorID, title, content, created_at, parent_id
			FROM posts
			WHERE parent_id = ?
			ORDER BY created_at ASC`, postID)
	if err != nil {
		logError(err)
		sendError(w, http.StatusInternalServerError, "Database error")
		return
	}
	defer rows.Close()

	var comments []Post
	for rows.Next() {
		var p Post
		if err := rows.Scan(&p.ID, &p.AuthorID, &p.Title, &p.Content, &p.CreatedAt, &p.ParentID); err != nil {
			logError(err)
			sendError(w, http.StatusInternalServerError, "Database error")
			return
		}
		p.Categories = getCategoriesForPost(p.ID)
		comments = append(comments, p)
	}
	sendJSON(w, http.StatusOK, comments)
}

// Categories Handlers
func handleCategories(w http.ResponseWriter, r *http.Request) {
	if r.URL.Path != "/categories" {
		sendError(w, http.StatusNotFound, "Not found")
		return
	}

	if _, ok := authenticate(w, r); !ok {
		return
	}

	if r.Method != http.MethodGet {
		sendError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	rows, err := db.Query("SELECT id, name FROM categories ORDER BY id")
	if err != nil {
		logError(err)
		sendError(w, http.StatusInternalServerError, "Database error")
		return
	}
	defer rows.Close()

	var categories []Category
	for rows.Next() {
		var c Category
		if err := rows.Scan(&c.ID, &c.Name); err != nil {
			logError(err)
			sendError(w, http.StatusInternalServerError, "Database error")
			return
		}
		categories = append(categories, c)
	}
	sendJSON(w, http.StatusOK, categories)
}

func handlePostsByCategoryID(w http.ResponseWriter, r *http.Request) {
	if _, ok := authenticate(w, r); !ok {
		return
	}

	parts := strings.Split(strings.TrimPrefix(r.URL.Path, "/categories/"), "/")
	if len(parts) != 2 || parts[1] != "posts" {
		sendError(w, http.StatusNotFound, "Not found")
		return
	}

	if r.Method != http.MethodGet {
		sendError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}

	categoryID, err := strconv.Atoi(parts[0])
	if err != nil {
		sendError(w, http.StatusBadRequest, "Invalid category ID")
		return
	}

	rows, err := db.Query(`
			SELECT p.id, p.authorID, p.title, p.content, p.created_at, p.parent_id
			FROM posts p
			JOIN posts_categories pc ON p.id = pc.post_id
			WHERE pc.category_id = ? AND p.parent_id = 0
			ORDER BY p.created_at DESC`, categoryID)
	if err != nil {
		logError(err)
		sendError(w, http.StatusInternalServerError, "Database error")
		return
	}
	defer rows.Close()

	var posts []Post
	for rows.Next() {
		var p Post
		if err := rows.Scan(&p.ID, &p.AuthorID, &p.Title, &p.Content, &p.CreatedAt, &p.ParentID); err != nil {
			logError(err)
			sendError(w, http.StatusInternalServerError, "Database error")
			return
		}
		p.Categories = getCategoriesForPost(p.ID)
		posts = append(posts, p)
	}
	sendJSON(w, http.StatusOK, posts)
}

// Helper Functions
func authenticate(w http.ResponseWriter, r *http.Request) (string, bool) {
	authHeader := r.Header.Get("Authorization")
	if authHeader == "" || !strings.HasPrefix(authHeader, "Bearer ") {
		sendError(w, http.StatusUnauthorized, "Authorization header missing or invalid")
		return "", false
	}
	sessionToken := strings.TrimPrefix(authHeader, "Bearer ")

	var userID string
	var expiresAtStr string
	err := db.QueryRow(`
			SELECT user_id, expires_at
			FROM sessions
			WHERE session_token = ?`, sessionToken).Scan(&userID, &expiresAtStr)
	if err == sql.ErrNoRows {
		sendError(w, http.StatusUnauthorized, "Invalid session token")
		return "", false
	}
	if err != nil {
		logError(err)
		sendError(w, http.StatusInternalServerError, "Database error")
		return "", false
	}

	expiresAt, err := time.Parse(time.RFC3339, expiresAtStr)
	if err != nil || time.Now().After(expiresAt) {
		sendError(w, http.StatusUnauthorized, "Session expired")
		return "", false
	}

	return userID, true
}

func generateSessionToken() string {
	return uuid.New().String()
}

func getCategoriesForPost(postID int) []Category {
	rows, err := db.Query(`
			SELECT c.id, c.name
			FROM categories c
			JOIN posts_categories pc ON c.id = pc.category_id
			WHERE pc.post_id = ?`, postID)
	if err != nil {
		logError(err)
		return nil
	}
	defer rows.Close()

	var categories []Category
	for rows.Next() {
		var c Category
		if err := rows.Scan(&c.ID, &c.Name); err != nil {
			logError(err)
			continue
		}
		categories = append(categories, c)
	}
	return categories
}

func sendJSON(w http.ResponseWriter, status int, data interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(data); err != nil {
		logError(err)
	}
}

func sendError(w http.ResponseWriter, status int, message string) {
	sendJSON(w, status, ErrorResponse{Error: message})
}

func logError(err error) {
	log.New(os.Stderr, "ERROR: ", log.Ldate|log.Ltime|log.Lshortfile).Println(err)
}
