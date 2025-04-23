// forum.js
// Base URL for API
const API_BASE_URL = '.';
const locale = 'en-GB';

// Session token storage
let sessionToken = localStorage.getItem("sessionToken") || null;
let currentUser = localStorage.getItem("currentUser") || null;

// WebSocket
let ws = null;

// DOM Elements
const loginModal = document.getElementById("login-modal");
const forumContainer = document.getElementById("forum-container");
const registerModal = document.getElementById("register-modal");
const createPostModal = document.getElementById("create-post-modal");
const commentsModal = document.getElementById("comments-modal");
const chatModal = document.getElementById("chat-modal");
const postsContainer = document.querySelector(".posts-container");
const chatSidebar = document.querySelector(".chat-sidebar");
const onlineUsersContainer = document.querySelector(".online-users");
const authInfo = document.getElementById("auth-info");
const logoutBtn = document.getElementById("logout-btn");
const tabs = document.querySelector(".tabs");
const chatMessages = document.getElementById("chat-messages");
const messageInput = document.getElementById("message-input");
const sendMessageBtn = document.getElementById("send-message-btn");
const chatRecipientName = document.getElementById("chat-recipient-name");

// Chat state
let currentChatUser = null;
let messagesOffset = 0;
let isLoadingMessages = false;
let typingTimeout = null;
let usersList = [];
let newMessages = new Set();

let lastScrollTop = 0; // helper to check scroll direction

// Utility Functions
function showModal(modal) {
    modal.classList.remove("hidden");
    document.body.style.overflow = "hidden"; 
}

function hideModal(modal) {
    modal.classList.add("hidden");
    document.body.style.overflow = "";
}

function fetchWithAuth(url, options = {}) {
    return fetch(url, {
        ...options,
        headers: {
            "Authorization": `Bearer ${sessionToken}`,
            "Content-Type": "application/json",
            ...(options.headers || {})
        }
    });
}

// Throttle function
function throttle(func, limit) {
    let inThrottle;
    return function (...args) {
        if (!inThrottle) {
            func.apply(this, args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    };
}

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

// Handle incoming messages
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

// Handle typing indicator
// type-in-progress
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

    // Fetch last message times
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

// Open chat modal
async function openChatModal(userID) {
    currentChatUser = userID;
    newMessages.delete(userID);
    chatRecipientName.textContent = userID;
    chatMessages.innerHTML = "";
    messagesOffset = 0;
    isLoadingMessages = false;

    // Update user status
    const user = usersList.find(u => u.id === userID);
    const statusEl = chatModal.querySelector(".user-status");
    statusEl.textContent = user && user.online ? "Online" : "Offline";
    statusEl.className = `user-status ${user && user.online ? "online" : "offline"}`;

    await loadMessages(userID);
    showModal(chatModal);
    chatMessages.scrollTop = chatMessages.scrollHeight;

    // Mark messages as read
    fetchWithAuth(`${API_BASE_URL}/messages?other_user_id=${userID}`);
    updateOnlineUsers();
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

// Check Authentication on Page Load
document.addEventListener("DOMContentLoaded", async () => {

    const authorized = await checkLogin();

    if (!authorized) {
        forumContainer.classList.add("hidden");
        showModal(loginModal);
    } else {
        forumContainer.classList.remove("hidden");
        chatSidebar.classList.remove("hidden");
        fetchUnreadMessages();
        updateAuthUI();
        fetchPosts();
        initWebSocket();
        await fetchAndPopulateCategories();
    }

    // Modal Close Buttons
    document.querySelectorAll(".close-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            const modalId = btn.getAttribute("data-close");
            const modal = document.getElementById(modalId);
            if (modal) {
                hideModal(modal);
                if (modalId === "chat-modal") {
                    currentChatUser = null;
                    chatMessages.innerHTML = "";
                }
            }
        });
    });

    // Modal Switching
    document.querySelectorAll(".switch-modal").forEach(link => {
        link.addEventListener("click", () => {
            const targetModalId = link.getAttribute("data-target");
            const closeModalId = link.getAttribute("data-close");
            hideModal(document.getElementById(closeModalId));
            showModal(document.getElementById(targetModalId));
        });
    });
});

// Existing functions (fetchAndPopulateCategories, login, register, logout, etc.) remain unchanged
// Add the following new endpoint for fetching users

// Update Auth UI
function updateAuthUI() {
    if (sessionToken) {
        authInfo.classList.remove("hidden");
        forumContainer.classList.remove("hidden");
        loginModal.classList.add("hidden");
        registerModal.classList.add("hidden");

        authInfo.innerHTML = `
            <span class="user-welcome">Welcome, ${currentUser}</span>
            <button id="logout-btn" class="btn btn-primary">Log out</button>
        `;

        document.getElementById("logout-btn").addEventListener("click", () => {
            sessionToken = null;
            currentUser = null;
            localStorage.clear();
            postsContainer.innerHTML = "";
            onlineUsersContainer.innerHTML = "";
            forumContainer.classList.add("hidden");
            authInfo.classList.add("hidden");
            const tabsContainer = document.querySelector(".tabs");
            tabsContainer.innerHTML = '<span class="tab active">All Categories</span><div class="create-post-button"><button id="create-post-btn" class="btn btn-secondary">Create Post</button></div>';
            showModal(loginModal);
            hideModal(createPostModal);
            hideModal(commentsModal);
            hideModal(registerModal);
            if (ws) ws.close();
        });

    } else {
        authInfo.classList.add("hidden");
        forumContainer.classList.add("hidden");
        showModal(loginModal);
        postsContainer.innerHTML = "";
        onlineUsersContainer.innerHTML = "";
        hideModal(createPostModal);
        hideModal(commentsModal);
        hideModal(registerModal);
    }
}

// Fetch and Populate Categories
async function fetchAndPopulateCategories() {
    const response = await fetchWithAuth(`${API_BASE_URL}/categories`);
    if (!response.ok) {
        console.error("Failed to fetch categories");
        return;
    }
    const categories = await response.json();
    const tabsContainer = document.querySelector(".tabs");

    categories.forEach(cat => {
        const tab = document.createElement("span");
        tab.className = "tab";
        tab.textContent = cat.name;
        tab.dataset.categoryId = cat.id;
        tabsContainer.insertBefore(tab, tabsContainer.querySelector(".create-post-button"));
    });

    const tabs = document.querySelectorAll('.tab');
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const categoryId = tab.getAttribute('data-category-id') || 'All Categories';
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            if (tab.textContent === "All Categories") {
                fetchPosts();
            } else {
                fetchPosts(categoryId);
            }
        });
    });
}

// Login form submission
document.getElementById("login-confirm-btn").addEventListener("click", async () => {
    const identifier = document.getElementById("login-identifier").value;
    const password = document.getElementById("login-password").value;

    try {
        const response = await fetch(`${API_BASE_URL}/login`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ identifier, password }),
        });

        const data = await response.json();

        if (response.ok) {
            sessionToken = data.session_token;
            currentUser = data.user_id;
            localStorage.setItem("sessionToken", sessionToken);
            localStorage.setItem("currentUser", currentUser);
            hideModal(loginModal);
            forumContainer.classList.remove("hidden");
            chatSidebar.classList.remove("hidden");
            updateAuthUI();
            fetchPosts();
            fetchUnreadMessages();
            initWebSocket();
            await fetchAndPopulateCategories();
            document.getElementById("login-identifier").value = "";
            document.getElementById("login-password").value = "";
        } else {
            alert(data.error || "Failed to login");
        }
    } catch (error) {
        console.error("Login error:", error);
        alert("Failed to login. Please try again.");
    }
});

// Register Handler
document.getElementById("register-confirm-btn").addEventListener("click", async () => {
    const reg = {
        id: document.getElementById("reg-nickname").value,
        email: document.getElementById("reg-email").value,
        password: document.getElementById("reg-password").value,
        firstname: document.getElementById("reg-firstname").value,
        secondname: document.getElementById("reg-lastname").value,
        age: parseInt(document.getElementById("reg-age").value),
        gender: document.getElementById("reg-gender").value
    };

    const response = await fetch(`${API_BASE_URL}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(reg)
    });

    const data = await response.json();
    if (response.ok) {
        alert("Registration successful! Please log in.");
        hideModal(registerModal);
        showModal(loginModal);
    } else {
        alert(data.error || "Registration failed");
    }
});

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

// Fetch and Display Posts
async function fetchPosts(categoryId = null) {
    const url = categoryId ? `${API_BASE_URL}/categories/${categoryId}/posts` : `${API_BASE_URL}/posts`;
    const response = await fetchWithAuth(url);
    if (!response.ok) {
        alert("Failed to fetch posts");
        return;
    }
    const posts = await response.json();
    displayPosts(posts);
}

function displayPosts(posts) {
    postsContainer.innerHTML = "";
    posts.forEach(post => {
        const postElement = document.createElement("div");
        postElement.className = "category-card";
        postElement.innerHTML = `
            <div class="category-header">
                <span class="category-icon"></span>
                <div>
                    <h3>${post.title}</h3>
                    <p>${post.content}</p>
                </div>
            </div>
            <div class="post-footer">
                <div class="tags">
                    ${post.categories.map(cat => `
                        <span class="tag ${getTagClass(cat.name)}">${cat.name}</span>
                    `).join('')}
                </div>
                <div class="comment-button">
                    <button class="btn btn-primary" data-post-id="${post.id}">Comments</button>
                </div>
            </div>
        `;

        // Добавляем обработчик для кнопки комментариев
        const commentBtn = postElement.querySelector('.comment-button button');
        commentBtn.addEventListener('click', () => {
            showCommentsModal(post.id);
        });

        postsContainer.appendChild(postElement);
    });
}

function getTagClass(category) {
    const classes = {
        "General": "blue",
        "Help": "green",
        "News": "violet",
        "Ads": "red",
        "Jobs": "orange"
    };
    return classes[category] || "blue";
}

// Create Post Modal
document.getElementById("create-post-btn").addEventListener("click", async () => {
    showModal(createPostModal);
    await populateCategoryTags();
});

async function populateCategoryTags() {
    const tagsContainer = document.getElementById("category-tags");
    tagsContainer.innerHTML = "";

    const response = await fetchWithAuth(`${API_BASE_URL}/categories`);
    if (!response.ok) {
        console.error("Failed to fetch categories");
        tagsContainer.innerHTML = "<p>Error loading categories</p>";
        return;
    }
    const categories = await response.json();

    categories.forEach(cat => {
        const tag = document.createElement("span");
        tag.className = `tag ${getTagClass(cat.name)}`;
        tag.textContent = cat.name;
        tag.dataset.categoryId = cat.id;
        tag.addEventListener("click", toggleTagSelection);
        tagsContainer.appendChild(tag);
    });
}

function toggleTagSelection(e) {
    e.target.classList.toggle("selected");
}

document.getElementById("post-submit-btn").addEventListener("click", async () => {
    const title = document.getElementById("post-title").value;
    const content = document.getElementById("post-content").value;
    const selectedCategories = Array.from(document.querySelectorAll("#category-tags .tag.selected"))
        .map(tag => parseInt(tag.dataset.categoryId))
        .filter(id => id);

    if (!content) {
        alert("Post content is required");
        return;
    }

    const response = await fetchWithAuth(`${API_BASE_URL}/posts`, {
        method: "POST",
        body: JSON.stringify({
            title: title || "",
            content,
            parent_id: 0,
            categories: selectedCategories
        })
    });

    if (response.ok) {
        hideModal(createPostModal);
        document.getElementById("post-title").value = "";
        document.getElementById("post-content").value = "";
        document.querySelectorAll("#category-tags .tag").forEach(tag => tag.classList.remove("selected"));
        fetchPosts();
    } else {
        const error = await response.json();
        alert(error.error || "Failed to create post");
    }
});

// Category Filter
tabs.addEventListener("click", async (e) => {
    const tab = e.target.closest(".tab");
    if (!tab) return;

    document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
    tab.classList.add("active");

    const categoryName = tab.textContent;
    if (categoryName === "All Categories") {
        fetchPosts();
    } else {
        const response = await fetchWithAuth(`${API_BASE_URL}/categories`);
        const categories = await response.json();
        const category = categories.find(c => c.name === categoryName);
        if (category) fetchPosts(category.id);
    }
});

// Comments Modal
async function showCommentsModal(postId) {
    const postResponse = await fetchWithAuth(`${API_BASE_URL}/posts/${postId}`);
    if (!postResponse.ok) {
        alert("Failed to fetch post");
        return;
    }
    const post = await postResponse.json();

    const commentsResponse = await fetchWithAuth(`${API_BASE_URL}/posts/${postId}/comments`);
    if (!commentsResponse.ok) {
        alert("Failed to fetch comments");
        return;
    }
    const comments = await commentsResponse.json() || [];

    const postHeader = commentsModal.querySelector(".post-header");
    postHeader.innerHTML = `
        <h3>${post.title}</h3>
        <span class="comment-post-info">Posted by ${post.author_id} at ${new Date(post.created_at).toLocaleString(locale)}</span>
        <p>${post.content}</p>
    `;

    const commentsContainer = commentsModal.querySelector(".comments-container");
    commentsContainer.innerHTML = "";
    if (comments.length === 0) {
        commentsContainer.innerHTML = `
            <div class="comment">
                <div class="comment-body">
                    <p>No comments yet. Be the first to comment!</p>
                </div>
            </div>
        `;
    } else {
        comments.reverse().forEach(comment => {
            const commentElement = document.createElement("div");
            commentElement.className = "comment";
            commentElement.innerHTML = `
                <div class="comment-header">
                    <span class="comment-author">${comment.author_id}</span>
                    <span class="comment-date">${new Date(comment.created_at).toLocaleString(locale)}</span>
                </div>
                <div class="comment-body">
                    <p>${comment.content}</p>
                </div>
            `;
            commentsContainer.appendChild(commentElement);
        });
    }

    showModal(commentsModal);
    document.getElementById("submit-comment-btn").dataset.postId = postId;
}

document.getElementById("submit-comment-btn").addEventListener("click", async () => {
    const postId = document.getElementById("submit-comment-btn").dataset.postId;
    const content = document.getElementById("comment-text").value;
    if (!postId || !content) {
        alert("Comment content is required");
        return;
    }

    const response = await fetchWithAuth(`${API_BASE_URL}/posts`, {
        method: "POST",
        body: JSON.stringify({ title: "", content, parent_id: parseInt(postId), categories: [] })
    });

    if (response.ok) {
        document.getElementById("comment-text").value = "";
        showCommentsModal(postId);
    } else {
        const error = await response.json();
        alert(error.error || "Failed to add comment");
    }
});

// Добавляем обработчик закрытия для модального окна комментариев
document.querySelector('#comments-modal .close-btn').addEventListener('click', () => {
    document.getElementById('comments-modal').classList.add('hidden');
});

// Load chat history
async function loadChatHistory(userId) {
    try {
        const response = await fetchWithAuth(`${API_BASE_URL}/messages?other_user_id=${userId}`);
        if (!response.ok) {
            console.error("Failed to load chat history");
            return;
        }
        const messages = await response.json();

        // Clear existing messages
        chatMessages.innerHTML = "";

        // Add messages to chat
        messages.reverse().forEach(msg => appendMessage(msg));

        // Scroll to bottom
        chatMessages.scrollTop = chatMessages.scrollHeight;
    } catch (error) {
        console.error("Error loading chat history:", error);
    }
}


// Function to authenticate session
async function checkLogin() {
    try {
        const response = await fetchWithAuth(`${API_BASE_URL}/auth`);

        // Check if the response is okay
        if (response.ok) {
            const data = await response.json();
            userID = data.user_id;
            localStorage.setItem('currentUser', userID)
            currentUser = userID;
            return true;
        } else {
            localStorage.clear()
            sessionToken = null
            currentUser = null
            return false;
        }
    } catch (error) {
        console.error('Error authenticating session:', error);
        return false
    }
}