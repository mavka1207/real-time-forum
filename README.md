# Real-Time Forum

A modern real-time forum application built with Go, WebSocket, and vanilla JavaScript. This single-page application enables real-time communication between users through posts, comments, and private messaging.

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
- Real-time post feed
- Dynamic comment loading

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
- **Gorilla WebSocket** - WebSocket implementation
- **bcrypt** - Password hashing
- **UUID** - Session management

### Frontend
- **Vanilla JavaScript** - Client-side logic
- **HTML5** - Structure
- **CSS3** - Styling
- **WebSocket API** - Real-time client-server communication

## Project Structure

# real-time-forum
Project 2 for JS curriculum (Grit:lab)

## Getting Started

1. Clone the repository:
bash
git clone https://github.com/yourusername/real-time-forum.git


2. Install dependencies:
bash
go mod download


3. Run the server:
bash
go run .


4. Access the application:

http://localhost:8080


## Features in Detail

### User Authentication
- Registration with validation
- Secure password storage
- Session-based authentication
- Auto-logout on session expiry

### Post Management
- Create posts with categories
- View posts in feed
- Comment system
- Category filtering

### Real-Time Chat
- Private messaging
- Online status updates
- Message history
- Real-time notifications
- Last message sorting

## Contributors
- [Oleg Balandin](https://github.com/olegamobile)
- [Kateryna Ovsiienko](https://github.com/mavka1207)

## License
This project is licensed under the MIT License - see the LICENSE file for details.