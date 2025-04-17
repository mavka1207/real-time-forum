const sessionToken = localStorage.getItem('sessionToken'); // Получаем токен
const ws = new WebSocket(`ws://localhost:8080/ws?token=${encodeURIComponent(sessionToken)}`);
const chat = document.getElementById('chat');
const messageInput = document.getElementById('message');
const sendButton = document.getElementById('send');

ws.onopen = () => {
	chat.innerHTML += '<p>Connected to chat!</p>';
};

ws.onmessage = (event) => {
	const msg = document.createElement('p');
	msg.textContent = event.data;
	chat.appendChild(msg);
	chat.scrollTop = chat.scrollHeight;
};

ws.onclose = () => {
	chat.innerHTML += '<p>Disconnected from chat.</p>';
};

sendButton.onclick = () => {
	const msg = messageInput.value.trim();
	if (msg !== '') {
		ws.send(msg);
		messageInput.value = '';
	}
};

messageInput.addEventListener('keypress', (e) => {
	if (e.key === 'Enter') {
		sendButton.click();
	}
});