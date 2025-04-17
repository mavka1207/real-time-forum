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
	mux.HandleFunc("/ws", handleConnections) // websocket for Live Chat

	// Serve static files from the "static" directory
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		// Serve index.html for the root path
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
		// Serve other static files (e.g., styles.css, forum.js)
		http.FileServer(http.Dir("static")).ServeHTTP(w, r)
	})

	go handleMessages()

	// Start server
	log.Println("Server starting on http://localhost:8080")
	if err := http.ListenAndServe(":8080", mux); err != nil {
		log.Fatal("Server failed to start:", err)
	}

}
