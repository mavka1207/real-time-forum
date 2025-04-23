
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

    // listerner for switching categories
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

        // Comments button listener
        const commentBtn = postElement.querySelector('.comment-button button');
        commentBtn.addEventListener('click', () => {
            showCommentsModal(post.id);
        });

        postsContainer.appendChild(postElement);
    });
}

// Create Post button listener + related functions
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

// Post creation handler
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

// Add comment handler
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

