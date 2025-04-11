// Wait until the page is fully loaded
window.addEventListener("DOMContentLoaded", () => {
    // Get form containers
    const loginForm = document.getElementById("login-form");
    const registerForm = document.getElementById("register-form");
  
    // Get toggle links
    const showRegister = document.getElementById("show-register");
    const showLogin = document.getElementById("show-login");
  
    // Show registration form, hide login
    if (showRegister) {
      showRegister.addEventListener("click", () => {
        loginForm.classList.add("hidden");
        registerForm.classList.remove("hidden");
      });
    }
  
    // Show login form, hide registration
    if (showLogin) {
      showLogin.addEventListener("click", () => {
        registerForm.classList.add("hidden");
        loginForm.classList.remove("hidden");
      });
    }

    // Получаем элементы модальных окон
    const loginBtn = document.getElementById('login-btn');
    const signupBtn = document.getElementById('signup-btn');
    const createPostBtn = document.getElementById('create-post-btn');
    const loginModal = document.getElementById('login-modal');
    const registerModal = document.getElementById('register-modal');
    const createPostModal = document.getElementById('create-post-modal');
    const closeButtons = document.querySelectorAll('.close-btn');
    const switchModalLinks = document.querySelectorAll('.switch-modal');

    // Функция для открытия модального окна
    function openModal(modal) {
        modal.classList.remove('hidden');
    }

    // Функция для закрытия модального окна
    function closeModal(modal) {
        modal.classList.add('hidden');
    }

    // Открытие модальных окон при клике на соответствующие кнопки
    if (loginBtn) {
        loginBtn.addEventListener('click', function() {
            openModal(loginModal);
        });
    }

    if (signupBtn) {
        signupBtn.addEventListener('click', function() {
            openModal(registerModal);
        });
    }

    if (createPostBtn) {
        createPostBtn.addEventListener('click', function() {
            openModal(createPostModal);
        });
    }

    // Закрытие модальных окон при клике на крестик
    closeButtons.forEach(button => {
        button.addEventListener('click', function() {
            const modalId = this.getAttribute('data-close');
            closeModal(document.getElementById(modalId));
        });
    });

    // Переключение между модальными окнами
    switchModalLinks.forEach(link => {
        link.addEventListener('click', function() {
            const closeModalId = this.getAttribute('data-close');
            const targetModalId = this.getAttribute('data-target');
            
            closeModal(document.getElementById(closeModalId));
            openModal(document.getElementById(targetModalId));
        });
    });

    // Закрытие модальных окон при клике вне их содержимого
    window.addEventListener('click', function(event) {
        if (event.target.classList.contains('modal')) {
            closeModal(event.target);
        }
    });

    // Получаем кнопки комментариев
    const commentBtns = document.querySelectorAll('[id^="comments-btn-"]');
    const commentsModal = document.getElementById('comments-modal');
    
    // Добавляем обработчики событий для кнопок комментариев
    commentBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            // Здесь можно добавить логику для загрузки комментариев для конкретного поста
            // const postId = this.getAttribute('data-post-id');
            // loadComments(postId);
            
            // Открываем модальное окно комментариев
            commentsModal.classList.remove('hidden');
        });
    });

    // Получаем элементы чата
    const userItems = document.querySelectorAll('.user-item');
    const chatModal = document.getElementById('chat-modal');
    const chatRecipientName = document.getElementById('chat-recipient-name');
    const chatMessages = document.getElementById('chat-messages');
    const messageInput = document.getElementById('message-input');
    const sendMessageBtn = document.getElementById('send-message-btn');
    
    // Открытие чата при клике на пользователя
    userItems.forEach(item => {
        item.addEventListener('click', function() {
            const userId = this.getAttribute('data-user-id');
            const userName = this.querySelector('.user-name').textContent;
            
            // Устанавливаем имя получателя
            chatRecipientName.textContent = userName;
            
            // Здесь можно добавить логику для загрузки сообщений
            // loadMessages(userId);
            
            // Открываем модальное окно чата
            chatModal.classList.remove('hidden');
        });
    });
    
    // Отправка сообщения
    if (sendMessageBtn) {
        sendMessageBtn.addEventListener('click', function() {
            const messageText = messageInput.value.trim();
            
            if (messageText) {
                // Создаем новое сообщение
                const now = new Date();
                const hours = now.getHours().toString().padStart(2, '0');
                const minutes = now.getMinutes().toString().padStart(2, '0');
                const timeString = `${hours}:${minutes}`;
                
                const messageElement = document.createElement('div');
                messageElement.className = 'message sent';
                messageElement.innerHTML = `
                    <div class="message-content">
                        <p>${messageText}</p>
                    </div>
                    <div class="message-time">${timeString}</div>
                `;
                
                // Добавляем сообщение в чат
                chatMessages.appendChild(messageElement);
                
                // Прокручиваем чат вниз
                chatMessages.scrollTop = chatMessages.scrollHeight;
                
                // Очищаем поле ввода
                messageInput.value = '';
                
                // Здесь можно добавить логику для отправки сообщения на сервер
                // sendMessageToServer(recipientId, messageText);
            }
        });
        
        // Отправка сообщения при нажатии Enter
        messageInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessageBtn.click();
            }
        });
    }
});