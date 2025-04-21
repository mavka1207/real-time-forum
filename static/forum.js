// Base URL for API
const API_BASE_URL = '.';

// Session token storage
let sessionToken = localStorage.getItem("sessionToken") || null;
let currentUser = localStorage.getItem("currentUser") || null;

// DOM Elements
const loginModal = document.getElementById("login-modal");
const forumContainer = document.getElementById("forum-container");
const registerModal = document.getElementById("register-modal");
const createPostModal = document.getElementById("create-post-modal");
const commentsModal = document.getElementById("comments-modal");
const postsContainer = document.querySelector(".posts-container");
const onlineUsersContainer = document.querySelector(".online-users");
const authInfo = document.getElementById("auth-info");
const logoutBtn = document.getElementById("logout-btn");
const tabs = document.querySelector(".tabs");

// Utility Functions
function showModal(modal) {
    modal.classList.remove("hidden");
}

function hideModal(modal) {
    modal.classList.add("hidden");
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

// Check Authentication on Page Load
document.addEventListener("DOMContentLoaded", async () => {
    if (!sessionToken) {
        forumContainer.classList.add("hidden");
        showModal(loginModal);
    } else {
        forumContainer.classList.remove("hidden");
        updateAuthUI();
        fetchPosts();
        fetchOnlineUsers();
        await fetchAndPopulateCategories(); // New function to load categories
    }

    // Modal Close Buttons
    document.querySelectorAll(".close-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            const modalId = btn.getAttribute("data-close");
            hideModal(document.getElementById(modalId));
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

// Fetch and Populate Categories
async function fetchAndPopulateCategories() {
    const response = await fetchWithAuth(`${API_BASE_URL}/categories`);
    if (!response.ok) {
        console.error("Failed to fetch categories");
        return;
    }
    const categories = await response.json();
    const tabsContainer = document.querySelector(".tabs");
    // tabsContainer.innerHTML = '<span class="tab active">All Categories</span>'; // Reset with default tab

    categories.forEach(cat => {
        const tab = document.createElement("span");
        tab.className = "tab";
        tab.textContent = cat.name;
        tab.dataset.categoryId = cat.id;
        tabsContainer.insertBefore(tab, tabsContainer.querySelector(".create-post-button"));
    });

    // Re-attach tab click event listener
    tabsContainer.addEventListener("click", async (e) => {
        const tab = e.target.closest(".tab");
        if (!tab) return;

        document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
        tab.classList.add("active");

        const categoryId = tab.dataset.categoryId;
        if (tab.textContent === "All Categories") {
            fetchPosts();
        } else {
            fetchPosts(categoryId);
        }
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
            // Store session token and user
            sessionToken = data.session_token;
            currentUser = identifier;
            localStorage.setItem("sessionToken", sessionToken);
            localStorage.setItem("currentUser", currentUser);
            
            // Hide login modal and show forum
            hideModal(loginModal);
            forumContainer.classList.remove("hidden");
            
            // Update UI and fetch data
            updateAuthUI();
            await fetchPosts();  // Загружаем посты
            await fetchOnlineUsers();  // Загружаем список пользователей
            await fetchAndPopulateCategories();  // Загружаем категории
            
            // Clear login form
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

// Logout Handler
logoutBtn.addEventListener("click", () => {
    // Clear session data
    sessionToken = null;
    currentUser = null;
    localStorage.removeItem("sessionToken");
    localStorage.removeItem("currentUser");
    
    // Clear content
    postsContainer.innerHTML = "";
    onlineUsersContainer.innerHTML = "";
    
    // Hide forum container and auth info
    forumContainer.classList.add("hidden");
    authInfo.classList.add("hidden");
    
    // Reset tabs
    const tabsContainer = document.querySelector(".tabs");
    tabsContainer.innerHTML = '<span class="tab active">All Categories</span><div class="create-post-button"><button id="create-post-btn" class="btn btn-secondary">Create Post</button></div>';
    
    // Show login modal
    showModal(loginModal);
    
    // Clear any open modals
    hideModal(createPostModal);
    hideModal(commentsModal);
    hideModal(registerModal);
});

// Update Auth UI
function updateAuthUI() {
    if (sessionToken) {
        // Show authenticated UI with username
        authInfo.classList.remove("hidden");
        authInfo.innerHTML = `
            <span class="user-welcome">Welcome, ${currentUser}</span>
            <button id="logout-btn" class="btn btn-primary">Log out</button>
        `;
        
        // Re-attach logout handler
        document.getElementById("logout-btn").addEventListener("click", () => {
            // Clear session data
            sessionToken = null;
            currentUser = null;
            localStorage.removeItem("sessionToken");
            localStorage.removeItem("currentUser");
            
            // Clear content and hide elements
            postsContainer.innerHTML = "";
            onlineUsersContainer.innerHTML = "";
            forumContainer.classList.add("hidden");
            authInfo.classList.add("hidden");
            
            // Show login modal
            showModal(loginModal);
        });

        forumContainer.classList.remove("hidden");
        loginModal.classList.add("hidden");
        registerModal.classList.add("hidden");
    } else {
        // Hide all content and show login
        authInfo.classList.add("hidden");
        forumContainer.classList.add("hidden");
        showModal(loginModal);
        
        // Clear content
        postsContainer.innerHTML = "";
        onlineUsersContainer.innerHTML = "";
        
        // Hide other modals
        hideModal(createPostModal);
        hideModal(commentsModal);
        hideModal(registerModal);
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
        "News": "blue",
        "Help": "green",
        "Share Knowledge": "violet",
        "Question": "red",
        "Discussion": "orange"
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
    tagsContainer.innerHTML = ""; // Clear existing tags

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

// Ensure getTagClass supports dynamic categories
function getTagClass(category) {
    const classes = {
        "General": "blue",
        "Help": "green",
        "News": "violet",
        "Ads": "red",
        "Jobs": "orange"
    };
    return classes[category] || "blue"; // Default to blue for unknown categories
}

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

// Fetch and Display Online Users
async function fetchOnlineUsers() {
    // Mock implementation (since backend doesn't provide this endpoint yet)
    const mockUsers = Array.from(document.querySelectorAll(".user-item")).map(item => ({
        id: item.getAttribute("data-user-id"),
        name: item.querySelector(".user-name").textContent,
        lastMessage: item.querySelector(".last-message").textContent,
        time: item.querySelector(".message-time").textContent,
        online: item.classList.contains("online")
    }));
    displayOnlineUsers(mockUsers);
}

function displayOnlineUsers(users) {
    onlineUsersContainer.innerHTML = "";
    users.forEach(user => {
        const userElement = document.createElement("div");
        userElement.className = `user-item ${user.online ? "online" : "offline"}`;
        userElement.setAttribute("data-user-id", user.id);
        userElement.innerHTML = `
            <div class="user-avatar">👤</div>
            <div class="user-info">
                <div class="user-name">${user.name}</div>
                <div class="last-message">${user.lastMessage}</div>
            </div>
            <div class="message-time">${user.time}</div>
        `;
        onlineUsersContainer.appendChild(userElement);
    });
}

// Comments Modal
async function showCommentsModal(postId) {
    console.log("Opening comments for post:", postId); // Для отладки

    try {
        const postResponse = await fetchWithAuth(`${API_BASE_URL}/posts/${postId}`);
        if (!postResponse.ok) {
            console.error("Failed to fetch post");
            return;
        }
        const post = await postResponse.json();

<<<<<<< HEAD
        // Обновляем содержимое модального окна
        document.getElementById('modal-author').textContent = post.author_id;
        document.getElementById('modal-date').textContent = new Date(post.created_at).toLocaleString();
        document.getElementById('modal-title').textContent = post.title;
        document.getElementById('modal-content').textContent = post.content;
=======
    // Populate post header
    const postHeader = commentsModal.querySelector(".post-header");
    postHeader.innerHTML = `

                <h3>${post.title}</h3>
                <span class="comment-post-info">Posted by ${post.author_id} at ${new Date(post.created_at).toLocaleString()}</span>
                <p>${post.content}</p>

    `;
>>>>>>> main

        // Показываем модальное окно
        const commentsModal = document.getElementById('comments-modal');
        commentsModal.classList.remove('hidden');

        // Загружаем комментарии
        const commentsResponse = await fetchWithAuth(`${API_BASE_URL}/posts/${postId}/comments`);
        if (!commentsResponse.ok) {
            console.error("Failed to fetch comments");
            return;
        }
        const comments = await commentsResponse.json();

        // Отображаем комментарии
        const commentsContainer = commentsModal.querySelector('.comments-container');
        if (!comments || comments.length === 0) {
            commentsContainer.innerHTML = '<div class="no-comments">No comments yet. Be the first to comment!</div>';
        } else {
            commentsContainer.innerHTML = comments.reverse().map(comment => `
                <div class="comment">
                    <div class="comment-header">
                        <span class="comment-author">${comment.author_id}</span>
                        <span class="comment-date">${new Date(comment.created_at).toLocaleString()}</span>
                    </div>
                    <div class="comment-body">
                        <p>${comment.content}</p>
                    </div>
                </div>
            `).join('');
        }

        // Сохраняем ID поста для формы комментария
        document.getElementById('submit-comment-btn').dataset.postId = postId;

    } catch (error) {
        console.error("Error in showCommentsModal:", error);
    }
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