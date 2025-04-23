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