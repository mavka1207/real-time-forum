package main

import (
	"database/sql"
	"fmt"
	"log"
	"time"

	_ "github.com/mattn/go-sqlite3" // SQLite3 driver; the blank import ensures the driver is included "_" is important!!!
)

var db *sql.DB

// Initdb initializes the SQLite database and returns a database connection object
func InitDB() *sql.DB {
	db, err := sql.Open("sqlite3", "data/forum.db")
	if err != nil {
		log.Println("Failed to initialize the database")
		log.Fatal(err)

	}
	return db
}

// removeExpiredSessions deletes all expired sessions, runs with dataCleanup()
func RemoveExpiredSessions() {
	_, err := db.Exec("DELETE FROM sessions WHERE expires_at < ?", time.Now())
	if err != nil {
		log.Printf("Error deleting expired sessions: %v\n", err.Error())
	}
}

// dataCleanup removes expired sessions or unused categories every given time interval
func DataCleanup(interval time.Duration, f func(), name string) {
	ticker := time.NewTicker(interval)
	f() // run cleanup at the start
	go func() {
		for range ticker.C {
			log.Println("Running", name, "cleanup...")
			f()
		}
	}()
}

func MakeTables() {

	// Create posts table if it doesn't exist
	createPostsTableQuery := `
		CREATE TABLE IF NOT EXISTS posts (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			base_id INTEGER DEFAULT 0,
			author TEXT NOT NULL,
			authorID TEXT,
			title TEXT DEFAULT '',
			content TEXT NOT NULL,
			created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
			parent_id INTEGER DEFAULT 0,
			FOREIGN KEY (authorID) REFERENCES users(id) ON DELETE SET NULL
		);`
	if _, err := db.Exec(createPostsTableQuery); err != nil {
		fmt.Println("Error creating posts table:", err)
		return
	}

	// Create messages table if it doesn't exist
	createMessagesTableQuery := `
		CREATE TABLE IF NOT EXISTS messages (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			sender_id TEXT NOT NULL,
			receiver_id TEXT NOT NULL,
			content TEXT NOT NULL,
			timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
			is_read BOOLEAN DEFAULT 0,
			
			FOREIGN KEY(sender_id) REFERENCES users(id),
			FOREIGN KEY(receiver_id) REFERENCES users(id)
		);`
	if _, err := db.Exec(createMessagesTableQuery); err != nil {
		fmt.Println("Error creating messages table:", err)
		return
	}

	// Create last table if it doesn't exist
	createLastMessagesTableQuery := `
		CREATE TABLE IF NOT EXISTS last_messages (
			user1_id TEXT NOT NULL,
			user2_id TEXT NOT NULL,
			last_message_id INTEGER,
			last_message_time DATETIME,
			
			PRIMARY KEY (user1_id, user2_id),
			FOREIGN KEY(last_message_id) REFERENCES messages(id)
		);`
	if _, err := db.Exec(createLastMessagesTableQuery); err != nil {
		fmt.Println("Error creating posts table:", err)
		return
	}

	// Create users table if it doesn't exist
	createUsersTableQuery := `
		CREATE TABLE IF NOT EXISTS users (
			id TEXT PRIMARY KEY,
			age INTEGER NOT NULL,
			gender TEXT NOT NULL,
			email TEXT UNIQUE NOT NULL,
			firstname TEXT NOT NULL,
			secondname TEXT NOT NULL,
    		is_online BOOLEAN NOT NULL DEFAULT 0,
    		last_seen DATETIME,
			password TEXT NOT NULL,  -- Hashed passwords
			created_at DATETIME DEFAULT CURRENT_TIMESTAMP
		);`
	if _, err := db.Exec(createUsersTableQuery); err != nil {
		fmt.Println("Error creating users table:", err)
		return
	}

	// Create sessions table if it doesn't exist
	createSessionsTableQuery := `
		CREATE TABLE IF NOT EXISTS sessions (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		user_id TEXT NOT NULL,
		session_token TEXT UNIQUE NOT NULL,
		expires_at DATETIME NOT NULL,
		FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
	);`
	if _, err := db.Exec(createSessionsTableQuery); err != nil {
		fmt.Println("Error creating sessions table:", err)
		return
	}

	// Create categories table if it doesn't exist
	createCategoriesTableQuery := `
	CREATE TABLE IF NOT EXISTS categories (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		name TEXT NOT NULL,
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		UNIQUE (name)  -- Prevents duplicate categories
	);`
	if _, err := db.Exec(createCategoriesTableQuery); err != nil {
		fmt.Println("Error creating reactions table:", err)
		return
	}

	// Create table to connect posts and categories if it doesn't exist
	createPostsCategoriesTableQuery := `
	CREATE TABLE IF NOT EXISTS posts_categories (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		post_id INTEGER NOT NULL,
		category_id INTEGER NOT NULL,
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
		FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE,
		UNIQUE (post_id, category_id) 
	);`
	if _, err := db.Exec(createPostsCategoriesTableQuery); err != nil {
		fmt.Println("Error creating reactions table:", err)
		return
	}

}
