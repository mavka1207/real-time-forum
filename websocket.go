package main

import (
	"log"
	"net/http"

	"github.com/gorilla/websocket"
)


var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	CheckOrigin:     func(r *http.Request) bool { return true },
}

var clients = make(map[Client]bool)

var broadcast = make(chan string)

func handleConnections(w http.ResponseWriter, r *http.Request) {

	userID, ok := authenticate(w, r)
	if !ok {
		log.Println("disconnected ws")
		return
	}

	// userID := "oleg22"

	ws, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Fatal(err)
	}
	defer ws.Close()

	currentClient := Client{
		Id:   userID,
		Conn: ws,
	}

	clients[currentClient] = true

	log.Println(clients)

	for {
		// ReadMessage returns messageType, message, and error
		_, msg, err := ws.ReadMessage()
		if err != nil {
			log.Printf("error: %v", err)
			delete(clients, currentClient)
			break
		}
		log.Println(currentClient.Id + ": " + string(msg))
		// Convert message to string and send to broadcast channel
		broadcast <- currentClient.Id + ": " + string(msg)
	}
}

func handleMessages() {
	for {
		msg := <-broadcast
		log.Println(clients, msg)
		for client := range clients {
			err := client.Conn.WriteMessage(websocket.TextMessage, []byte(msg))
			if err != nil {
				log.Printf("error: %v", err)
				client.Conn.Close()
				delete(clients, client)
			}
		}
	}
}
