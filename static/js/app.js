const API_BASE_URL = '.'; // Base URL for API
const locale = 'en-GB';

// Session token storage
let sessionToken = localStorage.getItem("sessionToken") || null;
let currentUser = localStorage.getItem("currentUser") || null;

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
