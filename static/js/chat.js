// WebSocket
let ws = null;


// Chat state
let currentChatUser = null;
let messagesOffset = 0;
let isLoadingMessages = false;
let typingTimeout = null;
let usersList = [];
let newMessages = new Set();

let lastScrollTop = 0; // helper to check scroll direction


// Initialize WebSocket
function initWebSocket() {
    if (!sessionToken) return;
    ws = new WebSocket(`ws://${window.location.host}/ws?token=${sessionToken}`);

    ws.onopen = () => {
        console.log("WebSocket connected");
        fetchOnlineUsers();
    };

    ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        switch (msg.type) {
            case "message":
                handleIncomingMessage(msg);
                break;
            case "typing":
                handleTypingIndicator(msg);
                break;
            case "user_status":
                handleUserStatus(msg);
                break;
        }
    };

    ws.onclose = () => {
        console.log("WebSocket disconnected");
        setTimeout(initWebSocket, 5000); // Reconnect after 5s
    };
}

// Handle incoming text messages
function handleIncomingMessage(msg) {
    if (msg.sender_id === currentChatUser || msg.receiver_id === currentChatUser) {
        if (!chatModal.classList.contains("hidden")) {
            appendMessage(msg);
            if (msg.receiver_id === currentUser) {
                fetchWithAuth(`${API_BASE_URL}/messages?other_user_id=${msg.sender_id}`);
            }
        } else {
            newMessages.add(msg.sender_id);
            updateOnlineUsers();
        }
    } else {
        newMessages.add(msg.sender_id);
        updateOnlineUsers();
    }

    updateUserLastMessageTime(msg.sender_id, msg.receiver_id, msg.timestamp);
}

// Handle user status updates
function handleUserStatus(msg) {
    const userIndex = usersList.findIndex(u => u.id === msg.user_id);

    if (msg.online && userIndex === -1) {
        // Add new online user
        usersList.push({
            id: msg.user_id,
            online: true,
            lastMessageTime: null
        });
    } else if (userIndex !== -1) {
        // Refresh statu of the existing user
        usersList[userIndex].online = msg.online;
    }

    // Refresh status in chat modal (if it's open)
    if (currentChatUser === msg.user_id && !chatModal.classList.contains("hidden")) {
        const statusEl = chatModal.querySelector(".user-status");
        statusEl.textContent = msg.online ? "Online" : "Offline";
        statusEl.className = `user-status ${msg.online ? "online" : "offline"}`;
    }

    updateOnlineUsers();
}

// Update user last message time for sorting
function updateUserLastMessageTime(senderID, receiverID, timestamp) {
    const otherUser = senderID === currentUser ? receiverID : senderID;
    const userIndex = usersList.findIndex(u => u.id === otherUser);
    if (userIndex !== -1) {
        usersList[userIndex].lastMessageTime = timestamp;
        updateOnlineUsers();
    }
}

// Fetch and display online users
async function fetchOnlineUsers() {
    const response = await fetchWithAuth(`${API_BASE_URL}/users`);
    if (!response.ok) {
        console.error("Failed to fetch users");
        return;
    }
    const allUsers = await response.json();

    // Filter users based on online status from WebSocket
    usersList = allUsers.map(user => ({
        id: user.id,
        online: user.is_online === "true" ? true : false,
        lastMessageTime: null
    }));

    // Fetch last messages time
    for (let user of usersList) {
        const response = await fetchWithAuth(`${API_BASE_URL}/lastmessage?other_user_id=${user.id}`);
        if (response.ok) {
            const lastMessageTime = await response.json();
            if (lastMessageTime && lastMessageTime.length > 0) {
                user.lastMessageTime = lastMessageTime;
            }
        }
    }

    updateOnlineUsers();
}

// Update online users display
function updateOnlineUsers() {
    // Sort users: by last message time (descending), then alphabetically
    usersList.sort((a, b) => {
        if (a.lastMessageTime && b.lastMessageTime) {
            return new Date(b.lastMessageTime) - new Date(a.lastMessageTime);
        } else if (a.lastMessageTime) {
            return -1;
        } else if (b.lastMessageTime) {
            return 1;
        } else {
            return a.id.localeCompare(b.id);
        }
    });

    onlineUsersContainer.innerHTML = "";

    usersList.forEach(user => {
        if (user.id !== currentUser) {
            const userElement = document.createElement("div");
            userElement.className = `user-item ${user.online ? "online" : "offline"}`;
            userElement.setAttribute("data-user-id", user.id);

            const timeStr = user.lastMessageTime
                ? new Date(user.lastMessageTime).toLocaleString(locale)
                : "";

            let tooltipText = ""
            if (timeStr.length > 0) {
                tooltipText = 'Last message: ' + timeStr;
            } else {
                tooltipText = "No conversations yet";
            }
            userElement.setAttribute("last-message-time", tooltipText);

            userElement.innerHTML = `
            <div class="user-avatar">👤</div>
            ${newMessages.has(user.id) ? '<div class="new-message-icon">💬</div>' : ''}
            <div class="user-info">
                <div class="user-name">${user.id}</div>
            <div class="last-message"></div>
            </div>
        `;
            userElement.addEventListener("click", () => openChatModal(user.id));
            onlineUsersContainer.appendChild(userElement);
        }
    });
}

// Load messages with pagination
async function loadMessages(userID, prepend = false) {
    if (isLoadingMessages) return;
    isLoadingMessages = true;
    const toScroll = chatMessages.scrollHeight;
    const response = await fetchWithAuth(
        `${API_BASE_URL}/messages?other_user_id=${userID}&offset=${messagesOffset}`
    );
    if (!response.ok) {
        console.error("Failed to fetch messages");
        isLoadingMessages = false;
        return;
    }
    const messages = await response.json();
    if (messages !== null) {
        messages.reverse().forEach(msg => appendMessage(msg, prepend));
        messagesOffset += messages.length;
    }
    
    if (prepend && messages !== null && messages.length > 0) {
        chatMessages.scrollTop = chatMessages.scrollHeight - toScroll;
    } else if (!prepend) {
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    isLoadingMessages = false;
}

// Append message to chat
function appendMessage(msg, prepend = false) {

    const isOwn = msg.sender_id === currentUser;
    const messageElement = document.createElement("div");
    messageElement.className = `message ${isOwn ? 'sent' : 'received'}`;

    const messageDate = new Date(msg.timestamp);
    const formattedDateTime = messageDate.toLocaleString(locale);

    messageElement.innerHTML = `
        <div class="message-content">
            <div class="message-info">
                <span class="message-author">${isOwn ? 'You' : msg.sender_id}</span>
                <span class="message-datetime">${formattedDateTime}</span>
            </div>
            <p>${msg.content}</p>
        </div>
    `;

    if (prepend) {
        chatMessages.insertBefore(messageElement, chatMessages.firstChild);
    } else {
        const indicator = chatMessages.querySelector(".typing-indicator");
        if (indicator && !isOwn) {
            indicator.remove();
            chatMessages.appendChild(messageElement);
        } else {
            chatMessages.insertBefore(messageElement, indicator);
        }
    }
     // Scroll to bottom
     chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Scroll handler for loading more messages
chatMessages.addEventListener("scroll", throttle(() => {
    const currentScrollTop = chatMessages.scrollTop;

    if (chatMessages.scrollTop < 200 && currentScrollTop < lastScrollTop && currentChatUser) {
        loadMessages(currentChatUser, true);
    }

    lastScrollTop = currentScrollTop;
}, 100));

// Send message
sendMessageBtn.addEventListener("click", () => {
    const content = messageInput.value.trim();
    if (!content || !currentChatUser) return;

    const timestamp = new Date().toLocaleString(locale);
    const message = {
        type: "message",
        receiver_id: currentChatUser,
        content: content,
    };

    ws.send(JSON.stringify(message));
    messageInput.value = "";
});

// Handle Enter key in message input
messageInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        sendMessageBtn.click();
    }
});

// Send typing indicator
messageInput.addEventListener("input", throttle(() => {
    if (currentChatUser) {
        ws.send(JSON.stringify({
            type: "typing",
            receiver_id: currentChatUser
        }));
    }
}, 250));

// Fetch unread messages and fill the set
async function fetchUnreadMessages() {
    const url = `${API_BASE_URL}/unreadmessages`;
    const response = await fetchWithAuth(url);
    if (!response.ok) {
        alert("Failed to fetch unread messages");
        return;
    }
    const idList = await response.json();
    if (idList && idList.length > 0) {
        idList.forEach(element => newMessages.add(element.receiver_id))
    }
}

// Load chat history
async function loadChatHistory(userId) {
    try {
        const response = await fetchWithAuth(`${API_BASE_URL}/messages?other_user_id=${userId}`);
        if (!response.ok) {
            console.error("Failed to load chat history");
            return;
        }
        const messages = await response.json();
        chatMessages.innerHTML = "";
        messages.reverse().forEach(msg => appendMessage(msg));

        // Scroll to bottom
        chatMessages.scrollTop = chatMessages.scrollHeight;
    } catch (error) {
        console.error("Error loading chat history:", error);
    }
}


// -------------------
// type-in-progress
// Handle typing indicator
function handleTypingIndicator(msg) {
    if (msg.sender_id === currentChatUser && msg.receiver_id === currentUser) {
        const typingIndicator = chatMessages.querySelector(".typing-indicator");
        if (!typingIndicator) {
            const indicator = document.createElement("div");
            indicator.className = "typing-indicator";
            chatMessages.appendChild(indicator);

            const indicatorText = document.createElement("div");
            indicatorText.className = "typing-indicator-text";
            indicatorText.textContent = `${msg.sender_id} is typing `;
            indicator.appendChild(indicatorText);

            const ticontainer = document.createElement("div");
            ticontainer.className = "ticontainer"
            indicator.appendChild(ticontainer);

            const tiblock = document.createElement("div");
            tiblock.className = "tiblock"
            ticontainer.appendChild(tiblock);

            for (let i = 0; i < 3; i++) {
                const tidot = document.createElement("div");
                tidot.className = "tidot"
                tiblock.appendChild(tidot);
            }

            chatMessages.scrollTop = chatMessages.scrollHeight;
        }
        clearTimeout(typingTimeout);
        typingTimeout = setTimeout(() => {
            const indicator = chatMessages.querySelector(".typing-indicator");
            if (indicator) indicator.remove();
        }, 2000);
    }
}
