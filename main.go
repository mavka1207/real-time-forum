package main

import (
	"database/sql"
	"log"
	"net/http"
	"os"

	_ "github.com/mattn/go-sqlite3"
)

const DEFAULT_CATEGORY = 1 // If no categories are selected use "General" (id=1) for new post
var db *sql.DB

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

	// Set all users to offline on startup
	_, err := db.Exec("UPDATE users SET is_online = 0")
	if err != nil {
		log.Fatal("Failed to set users offline:", err)
	}

	mux := http.NewServeMux()

	// Public endpoints
	mux.HandleFunc("/login", handleLogin)
	mux.HandleFunc("/register", handleRegister)

	// Protected endpoints
	mux.HandleFunc("/posts", handlePosts)
	mux.HandleFunc("/posts/", handlePostOrComments)
	mux.HandleFunc("/categories", handleCategories)
	mux.HandleFunc("/categories/", handlePostsByCategoryID)
	mux.HandleFunc("/messages", handleMessages)
	mux.HandleFunc("/unreadmessages", handleUnreadMessages)
	mux.HandleFunc("/lastmessage", handleLastMessage)
	mux.HandleFunc("/users", handleUsers)
	mux.HandleFunc("/auth", handleAuth)
	mux.HandleFunc("/ws", handleConnections)

	// Serve static files
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/" {
			http.ServeFile(w, r, "static/index.html")
			return
		}
		if r.URL.Path == "/test.html" {
			http.ServeFile(w, r, "static/test.html")
			return
		}
		if r.URL.Path == "/favicon.ico" {
			http.ServeFile(w, r, "static/favicon.ico")
			return
		}
		http.FileServer(http.Dir("static")).ServeHTTP(w, r)
	})

	go handleWSMessages()

	log.Println("Server starting on http://localhost:8080")
	if err := http.ListenAndServe(":8080", mux); err != nil {
		log.Fatal("Server failed to start:", err)
	}
}
