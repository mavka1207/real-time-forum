CREATE TABLE posts (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			base_id INTEGER DEFAULT 0,
			author TEXT NOT NULL,
			authorID TEXT,
			title TEXT DEFAULT '',
			content TEXT NOT NULL,
			created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
			parent_id INTEGER DEFAULT 0,
			FOREIGN KEY (authorID) REFERENCES users(id) ON DELETE SET NULL
		);
CREATE TABLE sqlite_sequence(name,seq);
CREATE TABLE messages (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			sender_id TEXT NOT NULL,
			receiver_id TEXT NOT NULL,
			content TEXT NOT NULL,
			timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
			is_read BOOLEAN DEFAULT 0,
			
			FOREIGN KEY(sender_id) REFERENCES users(id),
			FOREIGN KEY(receiver_id) REFERENCES users(id)
		);
CREATE TABLE last_messages (
			user1_id TEXT NOT NULL,
			user2_id TEXT NOT NULL,
			last_message_id INTEGER,
			last_message_time DATETIME,
			
			PRIMARY KEY (user1_id, user2_id),
			FOREIGN KEY(last_message_id) REFERENCES messages(id)
		);
CREATE TABLE users (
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
		);
CREATE TABLE sessions (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		user_id TEXT NOT NULL,
		username TEXT,
		session_token TEXT UNIQUE NOT NULL,
		expires_at DATETIME NOT NULL,
		FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
	);
CREATE TABLE categories (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		name TEXT NOT NULL,
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		UNIQUE (name)  -- Prevents duplicate categories
	);
CREATE TABLE posts_categories (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		post_id INTEGER NOT NULL,
		category_id INTEGER NOT NULL,
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
		FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
		FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE,
		UNIQUE (post_id, category_id) 
	);
