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

	SetOffline()
	RemoveExpiredSessions()

	// Public endpoints
	http.HandleFunc("/login", handleLogin)
	http.HandleFunc("/register", handleRegister)

	// Protected endpoints
	http.HandleFunc("/posts", handlePosts)
	http.HandleFunc("/posts/", handlePostOrComments)
	http.HandleFunc("/categories", handleCategories)
	http.HandleFunc("/categories/", handlePostsByCategoryID)
	http.HandleFunc("/messages", handleMessages)
	http.HandleFunc("/unreadmessages", handleUnreadMessages)
	http.HandleFunc("/lastmessage", handleLastMessage)
	http.HandleFunc("/users", handleUsers)
	http.HandleFunc("/auth", handleAuth)
	http.HandleFunc("/ws", handleConnections)

	// Serve static files
	http.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/" {
			http.ServeFile(w, r, "static/index.html")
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
	if err := http.ListenAndServe(":8080", nil); err != nil {
		log.Fatal("Server failed to start:", err)
	}
}
