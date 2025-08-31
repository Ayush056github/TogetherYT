const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Middleware
app.use(cors());
app.use(express.static(path.join(__dirname, 'public')));

// Store active rooms and connections
const rooms = new Map();
const userConnections = new Map();

io.on('connection', (socket) => {
  console.log(`User connected: ${socket.id}`);

  // Join or create a room
  socket.on('joinRoom', (roomId) => {
    let room = rooms.get(roomId);
    
    if (!room) {
      room = {
        id: roomId,
        users: [],
        maxUsers: 2
      };
      rooms.set(roomId, room);
    }

    if (room.users.length >= room.maxUsers) {
      socket.emit('roomFull', { message: 'Room is full' });
      return;
    }

    socket.join(roomId);
    room.users.push(socket.id);
    userConnections.set(socket.id, roomId);
    
    console.log(`User ${socket.id} joined room ${roomId}`);
    socket.emit('roomJoined', { roomId, users: room.users.length });
    
    // Notify other users in the room
    socket.to(roomId).emit('userJoined', { userId: socket.id });
    
    // If room is full, notify both users to start WebRTC
    if (room.users.length === 2) {
      io.to(roomId).emit('roomReady', { 
        message: 'Room is ready for WebRTC connection',
        users: room.users
      });
    }
  });

  // Handle WebRTC signaling
  socket.on('offer', (data) => {
    socket.to(data.roomId).emit('offer', {
      offer: data.offer,
      from: socket.id
    });
  });

  socket.on('answer', (data) => {
    socket.to(data.roomId).emit('answer', {
      answer: data.answer,
      from: socket.id
    });
  });

  socket.on('iceCandidate', (data) => {
    socket.to(data.roomId).emit('iceCandidate', {
      candidate: data.candidate,
      from: socket.id
    });
  });

  // Handle YouTube player state sync
  socket.on('playerStateChange', (data) => {
    socket.to(data.roomId).emit('playerStateChange', {
      state: data.state,
      currentTime: data.currentTime,
      from: socket.id
    });
  });

  // Handle chat messages (fallback if WebRTC data channel fails)
  socket.on('chatMessage', (data) => {
    io.to(data.roomId).emit('chatMessage', {
      message: data.message,
      username: data.username,
      timestamp: new Date().toISOString(),
      from: socket.id
    });
  });

  // Handle disconnection
  socket.on('disconnect', () => {
    console.log(`User disconnected: ${socket.id}`);
    
    const roomId = userConnections.get(socket.id);
    if (roomId) {
      const room = rooms.get(roomId);
      if (room) {
        room.users = room.users.filter(id => id !== socket.id);
        
        if (room.users.length === 0) {
          rooms.delete(roomId);
          console.log(`Room ${roomId} deleted`);
        } else {
          // Notify remaining users
          socket.to(roomId).emit('userLeft', { userId: socket.id });
        }
      }
      userConnections.delete(socket.id);
    }
  });
});

// Serve the main page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Open http://localhost:${PORT} in your browser`);
});
