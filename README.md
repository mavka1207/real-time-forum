# Real-Time Forum

A real-time forum application built with Go, WebSocket, and vanilla JavaScript. This single-page application enables real-time communication between users through posts, comments, and private messaging.

## Features

### Authentication
- User registration with detailed profile information
- Login using email or nickname
- Session management
- Secure password hashing

### Posts & Comments
- Create and view posts
- Categorize posts
- Comment on posts

### Real-Time Chat
- Private messaging between users
- Online/offline status indicators
- Message history with lazy loading
- Real-time message notifications
- Last message sorting
- Timestamp display for messages

## Technology Stack

### Backend
- **Go** - Server-side logic
- **SQLite** - Data storage
- **WebSocket** - Real-time communication

### Frontend
- **Vanilla JavaScript** - Client-side logic
- **HTML** - Structure
- **CSS** - Styling
- **WebSocket API** - Real-time client-server communication


## Getting Started

1. Clone the repository:
bash
git clone https://01.gritlab.ax/git/kovsiien/real-time-forum.git


2. Install dependencies:
```bash
go mod download
```

3. Run the server:
```bash
go run .
```

or if you want to fill in test data run with argument "fill":
```bash
go run . fill
```

in this case test users "user01" - "user09" are created with password "1"

4. Access the application:

http://localhost:8080



## Contributors
- [Oleg Balandin](https://github.com/olegamobile)
- [Kateryna Ovsiienko](https://github.com/mavka1207)

## License
This project is licensed under the MIT License - see the LICENSE file for details.