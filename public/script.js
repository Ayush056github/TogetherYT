// Global variables
let socket;
let peerConnection;
let dataChannel;
let youtubePlayer;
let currentRoomId = null;
let isInitiator = false;
let isConnected = false;
let isSynced = false;
let lastSyncTime = 0;
let syncThreshold = 1000; // 1 second threshold for sync

// DOM elements
const elements = {
    roomId: document.getElementById('roomId'),
    joinRoom: document.getElementById('joinRoom'),
    connectionStatus: document.getElementById('connectionStatus'),
    connectWebRTC: document.getElementById('connectWebRTC'),
    youtubeUrl: document.getElementById('youtubeUrl'),
    loadVideo: document.getElementById('loadVideo'),
    youtubePlayer: document.getElementById('youtubePlayer'),
    syncButton: document.getElementById('syncButton'),
    syncStatus: document.getElementById('syncStatus'),
    chatMessages: document.getElementById('chatMessages'),
    chatStatus: document.getElementById('chatStatus'),
    messageInput: document.getElementById('messageInput'),
    sendMessage: document.getElementById('sendMessage'),
    username: document.getElementById('username'),
    peerInfo: document.getElementById('peerInfo')
};

// Initialize the app
document.addEventListener('DOMContentLoaded', () => {
    initializeSocket();
    setupEventListeners();
    setupYouTubeAPI();
});

// Initialize Socket.io connection
function initializeSocket() {
    socket = io();
    
    socket.on('connect', () => {
        console.log('Connected to signaling server');
        updateConnectionStatus('connecting');
    });
    
    socket.on('disconnect', () => {
        console.log('Disconnected from signaling server');
        updateConnectionStatus('disconnected');
        resetWebRTC();
    });
    
    socket.on('roomJoined', (data) => {
        console.log('Joined room:', data.roomId);
        currentRoomId = data.roomId;
        updateConnectionStatus('connected');
        elements.connectWebRTC.disabled = false;
        elements.peerInfo.textContent = `Room: ${data.roomId} (${data.users}/2 users)`;
    });
    
    socket.on('roomFull', (data) => {
        alert('Room is full! Please try a different room ID.');
    });
    
    socket.on('roomReady', (data) => {
        console.log('Room is ready for WebRTC:', data);
        elements.peerInfo.textContent = `Room: ${currentRoomId} (2/2 users) - Ready for WebRTC`;
    });
    
    socket.on('userJoined', (data) => {
        console.log('User joined:', data.userId);
        elements.peerInfo.textContent = `Room: ${currentRoomId} (2/2 users) - Ready for WebRTC`;
    });
    
    socket.on('userLeft', (data) => {
        console.log('User left:', data.userId);
        elements.peerInfo.textContent = `Room: ${currentRoomId} (1/2 users) - Waiting for peer`;
        resetWebRTC();
    });
    
    // WebRTC signaling
    socket.on('offer', handleOffer);
    socket.on('answer', handleAnswer);
    socket.on('iceCandidate', handleIceCandidate);
    
    // YouTube sync
    socket.on('playerStateChange', handleRemotePlayerStateChange);
    
    // Chat fallback
    socket.on('chatMessage', handleChatMessage);
}

// Setup event listeners
function setupEventListeners() {
    elements.joinRoom.addEventListener('click', joinRoom);
    elements.connectWebRTC.addEventListener('click', startWebRTC);
    elements.loadVideo.addEventListener('click', loadYouTubeVideo);
    elements.syncButton.addEventListener('click', syncWithPartner);
    elements.sendMessage.addEventListener('click', sendChatMessage);
    elements.messageInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') sendChatMessage();
    });
}

// Setup YouTube IFrame API
function setupYouTubeAPI() {
    window.onYouTubeIframeAPIReady = () => {
        console.log('YouTube IFrame API ready');
    };
}

// Join room
function joinRoom() {
    const roomId = elements.roomId.value.trim();
    if (!roomId) {
        alert('Please enter a room ID');
        return;
    }
    
    socket.emit('joinRoom', roomId);
    elements.joinRoom.disabled = true;
    elements.joinRoom.textContent = 'Joining...';
}

// Start WebRTC connection
async function startWebRTC() {
    try {
        elements.connectWebRTC.disabled = true;
        elements.connectWebRTC.textContent = 'Connecting...';
        
        // Create peer connection
        const configuration = {
            iceServers: [
                { urls: 'stun:stun.l.google.com:19302' },
                { urls: 'stun:stun1.l.google.com:19302' }
            ]
        };
        
        peerConnection = new RTCPeerConnection(configuration);
        
        // Create data channel for chat
        dataChannel = peerConnection.createDataChannel('chat', {
            ordered: true
        });
        
        setupDataChannel(dataChannel);
        
        // Handle ICE candidates
        peerConnection.onicecandidate = (event) => {
            if (event.candidate) {
                socket.emit('iceCandidate', {
                    candidate: event.candidate,
                    roomId: currentRoomId
                });
            }
        };
        
        // Handle connection state changes
        peerConnection.onconnectionstatechange = () => {
            console.log('Connection state:', peerConnection.connectionState);
            if (peerConnection.connectionState === 'connected') {
                isConnected = true;
                elements.connectWebRTC.textContent = 'Connected';
                elements.connectWebRTC.classList.add('status-connected');
                elements.messageInput.disabled = false;
                elements.sendMessage.disabled = false;
                elements.syncButton.disabled = false;
                elements.chatStatus.textContent = 'WebRTC';
                elements.chatStatus.classList.remove('fallback');
            } else if (peerConnection.connectionState === 'failed' || 
                       peerConnection.connectionState === 'disconnected') {
                resetWebRTC();
            }
        };
        
        // Create offer
        const offer = await peerConnection.createOffer();
        await peerConnection.setLocalDescription(offer);
        
        socket.emit('offer', {
            offer: offer,
            roomId: currentRoomId
        });
        
        isInitiator = true;
        
    } catch (error) {
        console.error('Error starting WebRTC:', error);
        alert('Failed to start WebRTC connection');
        resetWebRTC();
    }
}

// Handle incoming offer
async function handleOffer(data) {
    try {
        if (peerConnection) {
            console.log('Received offer, but already have connection');
            return;
        }
        
        // Create peer connection
        const configuration = {
            iceServers: [
                { urls: 'stun:stun.l.google.com:19302' },
                { urls: 'stun:stun1.l.google.com:19302' }
            ]
        };
        
        peerConnection = new RTCPeerConnection(configuration);
        
        // Handle data channel
        peerConnection.ondatachannel = (event) => {
            const channel = event.channel;
            setupDataChannel(channel);
        };
        
        // Handle ICE candidates
        peerConnection.onicecandidate = (event) => {
            if (event.candidate) {
                socket.emit('iceCandidate', {
                    candidate: event.candidate,
                    roomId: currentRoomId
                });
            }
        };
        
        // Handle connection state changes
        peerConnection.onconnectionstatechange = () => {
            console.log('Connection state:', peerConnection.connectionState);
            if (peerConnection.connectionState === 'connected') {
                isConnected = true;
                elements.connectWebRTC.textContent = 'Connected';
                elements.connectWebRTC.classList.add('status-connected');
                elements.messageInput.disabled = false;
                elements.sendMessage.disabled = false;
                elements.syncButton.disabled = false;
                elements.chatStatus.textContent = 'WebRTC';
                elements.chatStatus.classList.remove('fallback');
            }
        };
        
        // Set remote description and create answer
        await peerConnection.setRemoteDescription(data.offer);
        const answer = await peerConnection.createAnswer();
        await peerConnection.setLocalDescription(answer);
        
        socket.emit('answer', {
            answer: answer,
            roomId: currentRoomId
        });
        
        isInitiator = false;
        
    } catch (error) {
        console.error('Error handling offer:', error);
        alert('Failed to handle WebRTC offer');
        resetWebRTC();
    }
}

// Handle incoming answer
async function handleAnswer(data) {
    try {
        if (peerConnection && peerConnection.signalingState !== 'closed') {
            await peerConnection.setRemoteDescription(data.answer);
        }
    } catch (error) {
        console.error('Error handling answer:', error);
    }
}

// Handle ICE candidates
async function handleIceCandidate(data) {
    try {
        if (peerConnection && peerConnection.signalingState !== 'closed') {
            await peerConnection.addIceCandidate(data.candidate);
        }
    } catch (error) {
        console.error('Error adding ICE candidate:', error);
    }
}

// Setup data channel
function setupDataChannel(channel) {
    dataChannel = channel;
    
    channel.onopen = () => {
        console.log('Data channel opened');
    };
    
    channel.onmessage = (event) => {
        try {
            const data = JSON.parse(event.data);
            if (data.type === 'chat') {
                addChatMessage(data.username, data.message, data.timestamp, false);
            } else if (data.type === 'playerState') {
                handleRemotePlayerStateChange(data);
            }
        } catch (error) {
            console.error('Error parsing data channel message:', error);
        }
    };
    
    channel.onclose = () => {
        console.log('Data channel closed');
    };
    
    channel.onerror = (error) => {
        console.error('Data channel error:', error);
    };
}

// Load YouTube video
function loadYouTubeVideo() {
    const url = elements.youtubeUrl.value.trim();
    if (!url) {
        alert('Please enter a YouTube URL');
        return;
    }
    
    const videoId = extractYouTubeVideoId(url);
    if (!videoId) {
        alert('Invalid YouTube URL');
        return;
    }
    
    if (youtubePlayer) {
        youtubePlayer.loadVideoById(videoId);
    } else {
        createYouTubePlayer(videoId);
    }
}

// Create YouTube player
function createYouTubePlayer(videoId) {
    youtubePlayer = new YT.Player('youtubePlayer', {
        height: '300',
        width: '100%',
        videoId: videoId,
        playerVars: {
            'playsinline': 1,
            'controls': 1,
            'rel': 0,
            'modestbranding': 1
        },
        events: {
            'onReady': onPlayerReady,
            'onStateChange': onPlayerStateChange
        }
    });
}

// Player ready callback
function onPlayerReady(event) {
    console.log('YouTube player ready');
    event.target.playVideo();
}

// Player state change callback
function onPlayerStateChange(event) {
    if (!isConnected || !isSynced) return;
    
    const currentTime = event.target.getCurrentTime();
    const now = Date.now();
    
    // Prevent rapid sync messages
    if (now - lastSyncTime < syncThreshold) return;
    
    lastSyncTime = now;
    
    // Send state change to peer
    if (dataChannel && dataChannel.readyState === 'open') {
        dataChannel.send(JSON.stringify({
            type: 'playerState',
            state: event.data,
            currentTime: currentTime,
            timestamp: now
        }));
    } else {
        // Fallback to socket.io
        socket.emit('playerStateChange', {
            state: event.data,
            currentTime: currentTime,
            roomId: currentRoomId
        });
    }
}

// Handle remote player state changes
function handleRemotePlayerStateChange(data) {
    if (!youtubePlayer || !isSynced) return;
    
    const currentTime = youtubePlayer.getCurrentTime();
    const remoteTime = data.currentTime;
    
    // Only sync if times are significantly different
    if (Math.abs(currentTime - remoteTime) > 2) {
        youtubePlayer.seekTo(remoteTime, true);
    }
    
    // Handle play/pause states
    if (data.state === YT.PlayerState.PLAYING) {
        youtubePlayer.playVideo();
    } else if (data.state === YT.PlayerState.PAUSED) {
        youtubePlayer.pauseVideo();
    }
}

// Sync with partner
function syncWithPartner() {
    if (!youtubePlayer || !isConnected) return;
    
    isSynced = true;
    elements.syncStatus.textContent = 'Synced with partner';
    elements.syncButton.textContent = 'Synced';
    elements.syncButton.disabled = true;
    
    // Send initial sync
    const currentTime = youtubePlayer.getCurrentTime();
    if (dataChannel && dataChannel.readyState === 'open') {
        dataChannel.send(JSON.stringify({
            type: 'playerState',
            state: youtubePlayer.getPlayerState(),
            currentTime: currentTime,
            timestamp: Date.now()
        }));
    }
}

// Send chat message
function sendChatMessage() {
    const message = elements.messageInput.value.trim();
    const username = elements.username.value.trim() || 'Anonymous';
    
    if (!message) return;
    
    if (dataChannel && dataChannel.readyState === 'open' && isConnected) {
        // Send via WebRTC data channel
        dataChannel.send(JSON.stringify({
            type: 'chat',
            username: username,
            message: message,
            timestamp: new Date().toISOString()
        }));
        
        // Add to local chat
        addChatMessage(username, message, new Date().toISOString(), true);
    } else {
        // Fallback to socket.io
        socket.emit('chatMessage', {
            message: message,
            username: username,
            roomId: currentRoomId
        });
    }
    
    elements.messageInput.value = '';
}

// Handle chat message (fallback)
function handleChatMessage(data) {
    if (data.from === socket.id) return; // Don't show own messages twice
    
    addChatMessage(data.username, data.message, data.timestamp, false);
}

// Add chat message to UI
function addChatMessage(username, message, timestamp, isOwn) {
    const messageDiv = document.createElement('div');
    messageDiv.className = 'chat-message';
    
    const time = new Date(timestamp).toLocaleTimeString();
    
    messageDiv.innerHTML = `
        <div class="message-header">
            <span class="username">${username}</span>
            <span class="timestamp">${time}</span>
        </div>
        <div class="message-text">${message}</div>
    `;
    
    if (isOwn) {
        messageDiv.style.borderLeftColor = '#28a745';
        messageDiv.querySelector('.username').style.color = '#28a745';
    }
    
    elements.chatMessages.appendChild(messageDiv);
    elements.chatMessages.scrollTop = elements.chatMessages.scrollHeight;
}

// Extract YouTube video ID from URL
function extractYouTubeVideoId(url) {
    const regex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
    const match = url.match(regex);
    return match ? match[1] : null;
}

// Update connection status
function updateConnectionStatus(status) {
    elements.connectionStatus.textContent = status.charAt(0).toUpperCase() + status.slice(1);
    elements.connectionStatus.className = `status-${status}`;
}

// Reset WebRTC connection
function resetWebRTC() {
    if (peerConnection) {
        peerConnection.close();
        peerConnection = null;
    }
    
    if (dataChannel) {
        dataChannel.close();
        dataChannel = null;
    }
    
    isConnected = false;
    isSynced = false;
    isInitiator = false;
    
    elements.connectWebRTC.disabled = false;
    elements.connectWebRTC.textContent = 'Connect WebRTC';
    elements.connectWebRTC.classList.remove('status-connected');
    elements.messageInput.disabled = true;
    elements.sendMessage.disabled = true;
    elements.syncButton.disabled = true;
    elements.syncButton.textContent = 'Sync with Partner';
    elements.syncStatus.textContent = 'Not synced';
    elements.chatStatus.textContent = 'WebRTC';
    elements.chatStatus.classList.remove('fallback');
    
    // Fallback to socket.io chat
    if (currentRoomId) {
        elements.chatStatus.textContent = 'Fallback';
        elements.chatStatus.classList.add('fallback');
        elements.messageInput.disabled = false;
        elements.sendMessage.disabled = false;
    }
}

// Utility function to format time
function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}
