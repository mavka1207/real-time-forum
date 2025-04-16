package main

import (
	"database/sql"
	"fmt"
	"log"
	"math/rand"
	"time"

	_ "github.com/mattn/go-sqlite3" // SQLite3 driver; the blank import ensures the driver is included "_" is important!!!
)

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

func fillData(DB *sql.DB) error {

	tx, err := DB.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	// === USERS ===
	userIDs := []string{}
	for i := 1; i <= 10; i++ {
		id := fmt.Sprintf("user%02d", i)
		userIDs = append(userIDs, id)
		_, err := tx.Exec(`
			INSERT INTO users (id, age, gender, email, firstname, secondname, is_online, last_seen, password)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			id,
			18+rand.Intn(15),
			[]string{"male", "female"}[i%2],
			fmt.Sprintf("user%02d@example.com", i),
			fmt.Sprintf("First%02d", i),
			fmt.Sprintf("Last%02d", i),
			rand.Intn(2),
			time.Now().Add(-time.Duration(rand.Intn(1000))*time.Minute),
			"hashed_password",
		)
		if err != nil {
			return err
		}
	}

	// === MESSAGES ===
	phrases := []string{
		"Hey! How's it going?",
		"Long time no see!",
		"Not much, just working. You?",
		"Have you watched the new series on Netflix?",
		"Yeah, I saw it last night. It was awesome!",
		"I’ve been super busy with work lately.",
		"Want to grab coffee sometime this week?",
		"Sure, how about Thursday afternoon?",
		"I’ve got a cool idea for our side project.",
		"Let’s meet and talk about it!",
		"Do you remember what we planned last weekend?",
		"I think we talked about going hiking.",
		"Sounds great. Let’s do it!",
		"What’s your schedule like tomorrow?",
		"I’ve got a meeting at 10, then I’m free.",
		"Alright, I’ll text you in the morning.",
		"Did you try that new recipe I sent you?",
		"Yes! It turned out surprisingly good.",
		"Awesome! I’ll try it this weekend.",
		"Talk later, I’m jumping into a meeting.",
		"Good luck with that! Speak soon.",
	}

	comments := []string{
		"Great post! I totally agree with your points.",
		"Thanks for sharing this, really helpful!",
		"I never thought about it that way before.",
		"This is something I’ve been struggling with too.",
		"Could you expand more on that last section?",
		"Awesome tips! I’m going to try these out.",
		"Really appreciate the insights.",
		"Do you have any book recommendations on this topic?",
		"I’ve bookmarked this for later. Thanks!",
		"Love your writing style, very clear and concise.",
	}
	for i := 0; i < 5; i++ {
		sender := userIDs[i]
		for j := i + 1; j < 5; j++ {
			receiver := userIDs[j]
			var lastMsgID int64
			var lastTime time.Time
			for k := 0; k < 30; k++ {
				timestamp := time.Now().Add(-time.Duration(rand.Intn(100000)) * time.Second)
				content := phrases[rand.Intn(len(phrases))]
				res, err := tx.Exec(`
					INSERT INTO messages (sender_id, receiver_id, content, timestamp)
					VALUES (?, ?, ?, ?)`,
					sender, receiver, content, timestamp,
				)
				if err != nil {
					return err
				}
				lastMsgID, _ = res.LastInsertId()
				lastTime = timestamp
				sender, receiver = receiver, sender
			}
			user1, user2 := userIDs[i], userIDs[j]
			if user1 > user2 {
				user1, user2 = user2, user1
			}
			_, err := tx.Exec(`
				INSERT OR REPLACE INTO last_messages (user1_id, user2_id, last_message_id, last_message_time)
				VALUES (?, ?, ?, ?)`,
				user1, user2, lastMsgID, lastTime,
			)
			if err != nil {
				return err
			}
		}
	}

	// === CATEGORIES ===
	categoryIDs := []int64{}
	for i := 1; i <= 5; i++ {
		res, err := tx.Exec(`
			INSERT INTO categories (name) VALUES (?)`,
			fmt.Sprintf("Category %d", i),
		)
		if err != nil {
			return err
		}
		cid, _ := res.LastInsertId()
		categoryIDs = append(categoryIDs, cid)
	}

	// === POSTS ===
	postIDs := []int64{}
	for i := 1; i <= 25; i++ {
		author := userIDs[rand.Intn(len(userIDs))]
		res, err := tx.Exec(`
			INSERT INTO posts (author, authorID, title, content)
			VALUES (?, ?, ?, ?)`,
			fmt.Sprintf("User %s", author),
			author,
			fmt.Sprintf("Post Title %d", i),
			fmt.Sprintf("This is content for post #%d.", i),
		)
		if err != nil {
			return err
		}
		postID, _ := res.LastInsertId()
		postIDs = append(postIDs, postID)

		catCount := 1 + rand.Intn(3)
		used := map[int]bool{}
		for j := 0; j < catCount; j++ {
			cidx := rand.Intn(len(categoryIDs))
			if used[cidx] {
				continue
			}
			used[cidx] = true
			_, err := tx.Exec(`
				INSERT OR IGNORE INTO posts_categories (post_id, category_id)
				VALUES (?, ?)`,
				postID, categoryIDs[cidx],
			)
			if err != nil {
				return err
			}
		}
	}

	// === COMMENTS ===
	for _, parentID := range postIDs[:10] {
		numComments := rand.Intn(5)
		for j := 0; j < numComments; j++ {
			author := userIDs[rand.Intn(len(userIDs))]
			_, err := tx.Exec(`
				INSERT INTO posts (author, authorID, title, content, parent_id)
				VALUES (?, ?, ?, ?, ?)`,
				fmt.Sprintf("User %s", author),
				author,
				"",
				comments[rand.Intn(len(comments))],
				parentID,
			)
			if err != nil {
				return err
			}
		}
	}

	if err := tx.Commit(); err != nil {
		return err
	}
	log.Println("✅ Test data inserted successfully.")
	return nil
}
