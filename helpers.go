package main

import (
	"database/sql"
	"encoding/json"
	"log"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/google/uuid"
)

// Helper Functions
func authenticate(w http.ResponseWriter, r *http.Request) (string, bool) {
	var sessionToken string

	if strings.HasPrefix(r.URL.Path, "/ws") {
		query := r.URL.Query()
		sessionToken = query.Get("token")
		if sessionToken == "" {
			sendError(w, http.StatusUnauthorized, "Missing token")
			return "", false
		}
	} else {
		authHeader := r.Header.Get("Authorization")
		if authHeader == "" || !strings.HasPrefix(authHeader, "Bearer ") {
			sendError(w, http.StatusUnauthorized, "Authorization header missing or invalid")
			return "", false
		}
		sessionToken = strings.TrimPrefix(authHeader, "Bearer ")
	}

	var userID string
	var expiresAtStr string

	row := db.QueryRow(`
			SELECT user_id, expires_at
			FROM sessions
			WHERE session_token = ?`, sessionToken)

	err := row.Scan(&userID, &expiresAtStr)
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
