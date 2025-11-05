// Global variables
let currentUser = null;
let currentChatRoom = null;
let chatSocket = null;
let chatRooms = [];
let typingTimer = null;

// Show/hide sections
function showSection(sectionName) {
    console.log('Showing section:', sectionName);
    
    // Hide all sections
    document.querySelectorAll('.section').forEach(section => {
        section.classList.add('hidden');
    });
    
    // Show selected section
    const targetSection = document.getElementById(sectionName + '-section');
    if (targetSection) {
        targetSection.classList.remove('hidden');
    } else {
        console.error('Section not found:', sectionName);
    }
    
    // Section-specific initialization
    switch(sectionName) {
        case 'chats':
            loadChatRooms();
            break;
        case 'discover':
            loadUserData();
            break;
        case 'profile':
            loadUserData();
            break;
    }
}

// Check if user is logged in
function checkAuth() {
    fetch('/api/users/me/')
        .then(response => {
            if (response.ok) {
                return response.json().then(user => {
                    currentUser = user;
                    showAuthenticatedUI();
                    showMessage('login-message', 'Welcome back!', 'success');
                });
            } else {
                throw new Error('Not authenticated');
            }
        })
        .catch(() => {
            showUnauthenticatedUI();
        });
}

// Show UI for authenticated users
function showAuthenticatedUI() {
    console.log('Showing authenticated UI');
    
    // Show authenticated navigation
    document.getElementById('nav-login').classList.add('hidden');
    document.getElementById('nav-register').classList.add('hidden');
    document.getElementById('nav-chats').classList.remove('hidden');
    document.getElementById('nav-discover').classList.remove('hidden');
    document.getElementById('nav-profile').classList.remove('hidden');
    document.getElementById('nav-logout').classList.remove('hidden');
    
    // Show chats section by default
    showSection('chats');
}

// Show UI for unauthenticated users
function showUnauthenticatedUI() {
    console.log('Showing unauthenticated UI');
    
    // Show unauthenticated navigation
    document.getElementById('nav-login').classList.remove('hidden');
    document.getElementById('nav-register').classList.remove('hidden');
    document.getElementById('nav-chats').classList.add('hidden');
    document.getElementById('nav-discover').classList.add('hidden');
    document.getElementById('nav-profile').classList.add('hidden');
    document.getElementById('nav-logout').classList.add('hidden');
    
    // Show login section by default
    showSection('login');
}

// Login form handler
document.getElementById('login-form').addEventListener('submit', function(e) {
    e.preventDefault();
    console.log('Login form submitted');
    
    const username = document.getElementById('login-username').value;
    const password = document.getElementById('login-password').value;
    
    if (!username || !password) {
        showMessage('login-message', 'Please fill in all fields', 'error');
        return;
    }
    
    showMessage('login-message', 'Logging in...', 'success');
    
    fetch('/api/users/login/', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': getCSRFToken()
        },
        body: JSON.stringify({ username, password })
    })
    .then(response => {
        if (response.ok) {
            return response.json().then(user => {
                currentUser = user;
                showAuthenticatedUI();
                showMessage('login-message', 'Login successful!', 'success');
                
                // Clear form
                document.getElementById('login-form').reset();
            });
        } else {
            return response.json().then(data => {
                showMessage('login-message', data.error || 'Login failed. Please check your credentials.', 'error');
            });
        }
    })
    .catch(error => {
        console.error('Login error:', error);
        showMessage('login-message', 'Network error. Please try again.', 'error');
    });
});

// Register form handler
document.getElementById('register-form').addEventListener('submit', function(e) {
    e.preventDefault();
    console.log('Register form submitted');
    
    const username = document.getElementById('register-username').value;
    const email = document.getElementById('register-email').value;
    const password = document.getElementById('register-password').value;
    const selfie = document.getElementById('register-selfie').files[0];
    
    if (!username || !email || !password || !selfie) {
        showMessage('register-message', 'Please fill in all fields', 'error');
        return;
    }
    
    showMessage('register-message', 'Creating account...', 'success');
    
    const formData = new FormData();
    formData.append('username', username);
    formData.append('email', email);
    formData.append('password', password);
    formData.append('selfie', selfie);
    
    fetch('/api/users/register/', {
        method: 'POST',
        headers: {
            'X-CSRFToken': getCSRFToken()
        },
        body: formData
    })
    .then(response => {
        if (response.ok) {
            return response.json().then(user => {
                currentUser = user;
                showAuthenticatedUI();
                showMessage('register-message', 'Registration successful!', 'success');
                
                // Clear form
                document.getElementById('register-form').reset();
            });
        } else {
            return response.json().then(data => {
                showMessage('register-message', data.error || 'Registration failed. Please try again.', 'error');
            });
        }
    })
    .catch(error => {
        console.error('Registration error:', error);
        showMessage('register-message', 'Network error. Please try again.', 'error');
    });
});

// Load chat rooms
function loadChatRooms() {
    if (!currentUser) return;
    
    console.log('Loading chat rooms...');
    
    fetch('/api/chat/rooms/')
        .then(response => {
            if (!response.ok) {
                throw new Error('Failed to load chat rooms');
            }
            return response.json();
        })
        .then(rooms => {
            chatRooms = rooms;
            displayChatRooms(rooms);
        })
        .catch(error => {
            console.error('Error loading chat rooms:', error);
            document.getElementById('sidebar-content').innerHTML = 
                '<p class="error">Error loading chats. Please try again.</p>';
        });
}

// Display chat rooms in sidebar
function displayChatRooms(rooms) {
    const sidebar = document.getElementById('sidebar-content');
    
    if (!rooms || rooms.length === 0) {
        sidebar.innerHTML = '<p>No chats yet. Start by following users and messaging them!</p>';
        return;
    }
    
    sidebar.innerHTML = '<h3>Your Chats</h3>';
    
    rooms.forEach(room => {
        const chatElement = document.createElement('div');
        chatElement.className = 'user-card';
        chatElement.onclick = () => openChat(room);
        
        const lastMessage = room.last_message ? 
            (room.last_message.content.length > 30 ? 
             room.last_message.content.substring(0, 30) + '...' : 
             room.last_message.content) : 
            'No messages yet';
        
        const unreadCount = room.unread_count > 0 ? 
            `<div class="unread-badge">${room.unread_count}</div>` : '';
        
        chatElement.innerHTML = `
            <div class="user-avatar">${room.other_user.username.charAt(0).toUpperCase()}</div>
            <div class="user-info">
                <div class="user-name">${room.other_user.username}</div>
                <div class="user-last-message">${lastMessage}</div>
            </div>
            ${unreadCount}
        `;
        
        sidebar.appendChild(chatElement);
    });
}

// Open a chat room
function openChat(room) {
    if (!room || !room.id) {
        console.error('Invalid room:', room);
        return;
    }
    
    console.log('Opening chat:', room.id);
    currentChatRoom = room;
    
    // Update UI - remove active class from all and add to current
    document.querySelectorAll('.user-card').forEach(card => {
        card.classList.remove('active');
    });
    
    // Find and activate the clicked card
    const cards = document.querySelectorAll('.user-card');
    for (let card of cards) {
        if (card.querySelector('.user-name').textContent === room.other_user.username) {
            card.classList.add('active');
            break;
        }
    }
    
    // Update chat header and show input
    document.getElementById('chat-with-user').textContent = `Chat with ${room.other_user.username}`;
    document.getElementById('chat-input').classList.remove('hidden');
    document.getElementById('chat-messages').innerHTML = '<div class="no-chat-selected">Loading messages...</div>';
    
    // Load message history
    fetch(`/api/chat/messages/${room.id}/`)
        .then(response => {
            if (!response.ok) {
                throw new Error('Failed to load messages');
            }
            return response.json();
        })
        .then(messages => {
            displayMessages(messages);
            
            // Mark messages as read
            if (room.unread_count > 0) {
                fetch(`/api/chat/messages/${room.id}/read/`, {
                    method: 'POST',
                    headers: {
                        'X-CSRFToken': getCSRFToken()
                    }
                }).then(() => {
                    // Refresh chat rooms to update unread counts
                    loadChatRooms();
                });
            }
        })
        .catch(error => {
            console.error('Error loading messages:', error);
            document.getElementById('chat-messages').innerHTML = 
                '<div class="error">Error loading messages. Please try again.</div>';
        });
    
    // Connect to WebSocket
    connectWebSocket(room.id);
}

// Connect to WebSocket for real-time messaging
function connectWebSocket(roomId) {
    // Close existing connection
    if (chatSocket) {
        chatSocket.close();
    }
    
    // Create new WebSocket connection
    const wsScheme = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${wsScheme}//${window.location.host}/ws/chat/${roomId}/`;
    
    console.log('Connecting to WebSocket:', wsUrl);
    
    chatSocket = new WebSocket(wsUrl);
    
    chatSocket.onopen = function(e) {
        console.log('WebSocket connection established');
    };
    
    chatSocket.onmessage = function(e) {
        try {
            const data = JSON.parse(e.data);
            handleWebSocketMessage(data);
        } catch (error) {
            console.error('Error parsing WebSocket message:', error);
        }
    };
    
    chatSocket.onclose = function(e) {
        console.log('WebSocket connection closed:', e.code, e.reason);
    };
    
    chatSocket.onerror = function(e) {
        console.error('WebSocket error:', e);
    };
}

// Handle WebSocket messages
function handleWebSocketMessage(data) {
    console.log('WebSocket message received:', data);
    
    if (data.type === 'chat_message') {
        // Add new message to chat
        const message = {
            id: data.message_id,
            content: data.content,
            sender: { username: data.sender },
            timestamp: data.timestamp,
            read: true
        };
        
        addMessageToChat(message);
        scrollToBottom();
        
        // Refresh chat rooms to update last message
        loadChatRooms();
        
    } else if (data.type === 'typing') {
        // Show typing indicator
        const typingIndicator = document.getElementById('typing-indicator');
        if (data.is_typing) {
            typingIndicator.textContent = `${data.user} is typing...`;
            typingIndicator.classList.remove('hidden');
        } else {
            typingIndicator.classList.add('hidden');
        }
    } else if (data.type === 'error') {
        console.error('WebSocket error:', data.error);
        showMessage('chat-messages', data.error, 'error');
    }
}

// Display messages in chat
function displayMessages(messages) {
    const chatMessages = document.getElementById('chat-messages');
    chatMessages.innerHTML = '';
    
    if (!messages || messages.length === 0) {
        chatMessages.innerHTML = '<div class="no-chat-selected">No messages yet. Start the conversation!</div>';
        return;
    }
    
    messages.forEach(message => {
        addMessageToChat(message);
    });
    
    scrollToBottom();
}

// Add a single message to chat
function addMessageToChat(message) {
    const chatMessages = document.getElementById('chat-messages');
    
    // Remove "no messages" placeholder if it exists
    if (chatMessages.querySelector('.no-chat-selected')) {
        chatMessages.innerHTML = '';
    }
    
    const messageElement = document.createElement('div');
    
    const isOwnMessage = message.sender.username === currentUser.username;
    messageElement.className = `message ${isOwnMessage ? 'own' : 'other'}`;
    
    const time = new Date(message.timestamp).toLocaleTimeString([], { 
        hour: '2-digit', 
        minute: '2-digit' 
    });
    
    messageElement.innerHTML = `
        <div class="message-bubble">
            ${!isOwnMessage ? `<div class="message-sender">${message.sender.username}</div>` : ''}
            <div class="message-content">${escapeHtml(message.content)}</div>
            <div class="message-time">${time}</div>
        </div>
    `;
    
    chatMessages.appendChild(messageElement);
}

// Send a message
function sendMessage() {
    const messageInput = document.getElementById('message-input');
    const content = messageInput.value.trim();
    
    if (!content) {
        return;
    }
    
    if (!chatSocket || chatSocket.readyState !== WebSocket.OPEN) {
        showMessage('chat-messages', 'Connection lost. Please refresh the page.', 'error');
        return;
    }
    
    // Send via WebSocket
    chatSocket.send(JSON.stringify({
        type: 'chat_message',
        content: content
    }));
    
    // Clear input
    messageInput.value = '';
    
    // Stop typing indicator
    stopTyping();
}

// Handle Enter key press
function handleKeyPress(event) {
    if (event.key === 'Enter') {
        sendMessage();
    } else {
        // Start typing indicator
        startTyping();
    }
}

// Start typing indicator
function startTyping() {
    if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
        chatSocket.send(JSON.stringify({
            type: 'typing',
            is_typing: true
        }));
        
        // Clear existing timer
        if (typingTimer) {
            clearTimeout(typingTimer);
        }
        
        // Set timer to stop typing indicator
        typingTimer = setTimeout(stopTyping, 1000);
    }
}

// Stop typing indicator
function stopTyping() {
    if (chatSocket && chatSocket.readyState === WebSocket.OPEN) {
        chatSocket.send(JSON.stringify({
            type: 'typing',
            is_typing: false
        }));
    }
    
    if (typingTimer) {
        clearTimeout(typingTimer);
        typingTimer = null;
    }
}

// Start chat with user
function startChat(username) {
    if (!username) {
        console.error('No username provided');
        return;
    }
    
    console.log('Starting chat with:', username);
    
    fetch(`/api/chat/rooms/${username}/`, {
        method: 'POST',
        headers: {
            'X-CSRFToken': getCSRFToken()
        }
    })
    .then(response => {
        if (!response.ok) {
            throw new Error('Failed to start chat');
        }
        return response.json();
    })
    .then(room => {
        showSection('chats');
        // Give a small delay for the chat rooms to load
        setTimeout(() => {
            openChat(room);
        }, 500);
    })
    .catch(error => {
        console.error('Error starting chat:', error);
        showMessage('search-results', 'Error starting chat. Please try again.', 'error');
    });
}

// Search users
function searchUsers(query) {
    if (!query || query.length < 2) {
        document.getElementById('search-results').innerHTML = '';
        return;
    }
    
    console.log('Searching users:', query);
    
    fetch(`/api/users/search/?q=${encodeURIComponent(query)}`)
        .then(response => {
            if (!response.ok) {
                throw new Error('Search failed');
            }
            return response.json();
        })
        .then(users => {
            const results = document.getElementById('search-results');
            results.innerHTML = '';
            
            if (!users || users.length === 0) {
                results.innerHTML = '<p>No users found.</p>';
                return;
            }
            
            users.forEach(user => {
                if (user.username !== currentUser.username) {
                    const userCard = createUserCard(user);
                    results.appendChild(userCard);
                }
            });
        })
        .catch(error => {
            console.error('Search error:', error);
            document.getElementById('search-results').innerHTML = 
                '<p class="error">Search failed. Please try again.</p>';
        });
}

// Create user card element
function createUserCard(user) {
    const card = document.createElement('div');
    card.className = 'user-card';
    
    card.innerHTML = `
        <div class="user-avatar">${user.username.charAt(0).toUpperCase()}</div>
        <div class="user-info">
            <div class="user-name">${user.username}</div>
            <div class="follow-status" id="status-${user.username}">Loading...</div>
        </div>
        <div>
            <button class="btn btn-small" onclick="toggleFollow('${user.username}')" id="btn-${user.username}">Follow</button>
            <button class="btn btn-small" onclick="startChat('${user.username}')">Message</button>
        </div>
    `;
    
    // Check follow status
    checkFollowStatus(user.username);
    
    return card;
}

// Check follow status for a user
function checkFollowStatus(username) {
    fetch(`/api/users/check-mutual-follow/${username}/`)
        .then(response => {
            if (!response.ok) {
                throw new Error('Failed to check follow status');
            }
            return response.json();
        })
        .then(data => {
            const statusElement = document.getElementById(`status-${username}`);
            const buttonElement = document.getElementById(`btn-${username}`);
            
            if (!statusElement || !buttonElement) return;
            
            if (data.is_mutual) {
                statusElement.textContent = 'Mutual follow';
                buttonElement.textContent = 'Unfollow';
                buttonElement.className = 'btn btn-small btn-danger';
            } else {
                fetch(`/api/users/${username}/`)
                    .then(response => {
                        if (!response.ok) {
                            throw new Error('Failed to get user data');
                        }
                        return response.json();
                    })
                    .then(userData => {
                        if (userData.is_following) {
                            statusElement.textContent = 'You follow them';
                            buttonElement.textContent = 'Unfollow';
                            buttonElement.className = 'btn btn-small btn-danger';
                        } else if (userData.is_followed_by) {
                            statusElement.textContent = 'Follows you';
                            buttonElement.textContent = 'Follow back';
                            buttonElement.className = 'btn btn-small btn-success';
                        } else {
                            statusElement.textContent = 'Not following';
                            buttonElement.textContent = 'Follow';
                            buttonElement.className = 'btn btn-small';
                        }
                    })
                    .catch(error => {
                        console.error('Error checking user data:', error);
                        statusElement.textContent = 'Error';
                    });
            }
        })
        .catch(error => {
            console.error('Error checking follow status:', error);
            const statusElement = document.getElementById(`status-${username}`);
            if (statusElement) {
                statusElement.textContent = 'Error';
            }
        });
}

// Toggle follow/unfollow
function toggleFollow(username) {
    const buttonElement = document.getElementById(`btn-${username}`);
    if (!buttonElement) return;
    
    const isCurrentlyFollowing = buttonElement.textContent === 'Unfollow';
    
    if (isCurrentlyFollowing) {
        // Unfollow
        fetch(`/api/users/follow/${username}/`, {
            method: 'DELETE',
            headers: {
                'X-CSRFToken': getCSRFToken()
            }
        })
        .then(response => {
            if (response.ok) {
                checkFollowStatus(username);
                loadUserData(); // Refresh lists
            } else {
                throw new Error('Unfollow failed');
            }
        })
        .catch(error => {
            console.error('Unfollow error:', error);
            showMessage('search-results', 'Error unfollowing user', 'error');
        });
    } else {
        // Follow
        fetch(`/api/users/follow/${username}/`, {
            method: 'POST',
            headers: {
                'X-CSRFToken': getCSRFToken()
            }
        })
        .then(response => {
            if (response.ok) {
                checkFollowStatus(username);
                loadUserData(); // Refresh lists
            } else {
                throw new Error('Follow failed');
            }
        })
        .catch(error => {
            console.error('Follow error:', error);
            showMessage('search-results', 'Error following user', 'error');
        });
    }
}

// Load user data (followers, following, profile)
function loadUserData() {
    if (!currentUser) return;
    
    // Load profile
    fetch('/api/users/profile/')
        .then(response => {
            if (!response.ok) {
                throw new Error('Failed to load profile');
            }
            return response.json();
        })
        .then(profile => {
            document.getElementById('profile-info').innerHTML = `
                <p><strong>Username:</strong> ${escapeHtml(profile.user.username)}</p>
                <p><strong>Email:</strong> ${escapeHtml(profile.user.email)}</p>
                <p><strong>Followers:</strong> ${profile.followers_count}</p>
                <p><strong>Following:</strong> ${profile.following_count}</p>
                <p><strong>Verified:</strong> ${profile.is_verified ? 'Yes' : 'No'}</p>
            `;
        })
        .catch(error => {
            console.error('Error loading profile:', error);
            document.getElementById('profile-info').innerHTML = 
                '<p class="error">Error loading profile</p>';
        });

    // Load followers
    fetch(`/api/users/${currentUser.username}/followers/`)
        .then(response => {
            if (!response.ok) {
                throw new Error('Failed to load followers');
            }
            return response.json();
        })
        .then(followers => {
            const list = document.getElementById('followers-list');
            list.innerHTML = '';
            
            if (!followers || followers.length === 0) {
                list.innerHTML = '<p>No followers yet.</p>';
                return;
            }
            
            followers.forEach(follow => {
                const follower = follow.follower;
                const item = document.createElement('div');
                item.className = 'user-card';
                item.innerHTML = `
                    <div class="user-avatar">${follower.username.charAt(0).toUpperCase()}</div>
                    <div class="user-info">
                        <div class="user-name">${follower.username}</div>
                    </div>
                    <button class="btn btn-small" onclick="startChat('${follower.username}')">Message</button>
                `;
                list.appendChild(item);
            });
        })
        .catch(error => {
            console.error('Error loading followers:', error);
            document.getElementById('followers-list').innerHTML = 
                '<p class="error">Error loading followers</p>';
        });

    // Load following
    fetch(`/api/users/${currentUser.username}/following/`)
        .then(response => {
            if (!response.ok) {
                throw new Error('Failed to load following');
            }
            return response.json();
        })
        .then(following => {
            const list = document.getElementById('following-list');
            list.innerHTML = '';
            
            if (!following || following.length === 0) {
                list.innerHTML = '<p>Not following anyone yet.</p>';
                return;
            }
            
            following.forEach(follow => {
                const followingUser = follow.following;
                const item = document.createElement('div');
                item.className = 'user-card';
                item.innerHTML = `
                    <div class="user-avatar">${followingUser.username.charAt(0).toUpperCase()}</div>
                    <div class="user-info">
                        <div class="user-name">${followingUser.username}</div>
                    </div>
                    <button class="btn btn-small btn-danger" onclick="toggleFollow('${followingUser.username}')">Unfollow</button>
                    <button class="btn btn-small" onclick="startChat('${followingUser.username}')">Message</button>
                `;
                list.appendChild(item);
            });
        })
        .catch(error => {
            console.error('Error loading following:', error);
            document.getElementById('following-list').innerHTML = 
                '<p class="error">Error loading following</p>';
        });
}

// Logout
function logout() {
    console.log('Logging out...');
    
    // Close WebSocket connection
    if (chatSocket) {
        chatSocket.close();
    }
    
    fetch('/api/users/logout/', {
        method: 'POST',
        headers: {
            'X-CSRFToken': getCSRFToken()
        }
    })
    .then(() => {
        currentUser = null;
        currentChatRoom = null;
        chatSocket = null;
        chatRooms = [];
        showUnauthenticatedUI();
    })
    .catch(error => {
        console.error('Logout error:', error);
        // Still show unauthenticated UI even if logout request fails
        currentUser = null;
        currentChatRoom = null;
        chatSocket = null;
        chatRooms = [];
        showUnauthenticatedUI();
    });
}

// Utility functions
function getCSRFToken() {
    const name = 'csrftoken';
    let cookieValue = null;
    if (document.cookie && document.cookie !== '') {
        const cookies = document.cookie.split(';');
        for (let i = 0; i < cookies.length; i++) {
            const cookie = cookies[i].trim();
            if (cookie.substring(0, name.length + 1) === (name + '=')) {
                cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
                break;
            }
        }
    }
    return cookieValue;
}

function showMessage(elementId, message, type) {
    const element = document.getElementById(elementId);
    if (element) {
        element.innerHTML = `<div class="${type}">${message}</div>`;
        setTimeout(() => {
            element.innerHTML = '';
        }, 5000);
    }
}

function escapeHtml(unsafe) {
    return unsafe
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function scrollToBottom() {
    const chatMessages = document.getElementById('chat-messages');
    if (chatMessages) {
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }
}

// Initialize
document.addEventListener('DOMContentLoaded', function() {
    console.log('DOM loaded, initializing app...');
    checkAuth();
    
    // Add event listeners for navigation
    document.querySelectorAll('nav a').forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const section = this.getAttribute('onclick').match(/'([^']+)'/)[1];
            showSection(section);
        });
    });
});