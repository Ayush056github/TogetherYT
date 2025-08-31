# TogetherYT - Watch YouTube Together

A WebRTC-based web application that allows two users to watch YouTube videos together in real-time synchronization with built-in chat functionality.

## Features

- **Real-time YouTube Sync**: Synchronized play, pause, and seek operations between two users
- **WebRTC Peer-to-Peer**: Direct connection between users for low-latency communication
- **Live Chat**: Real-time messaging using WebRTC data channels with fallback to Socket.io
- **Room-based System**: Create or join rooms with unique IDs
- **Responsive Design**: Modern, mobile-friendly UI
- **Automatic Fallback**: Graceful degradation when WebRTC fails

## Tech Stack

- **Frontend**: HTML5, CSS3, JavaScript (ES6+)
- **Backend**: Node.js, Express.js
- **Real-time Communication**: Socket.io, WebRTC
- **YouTube Integration**: YouTube IFrame API
- **Styling**: Custom CSS with responsive design

## Prerequisites

- Node.js (v14 or higher)
- npm or yarn
- Modern web browser with WebRTC support

## Installation

1. **Clone or download the project files**
   ```bash
   # If you have git installed
   git clone <repository-url>
   cd TogetherYT
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start the server**
   ```bash
   npm start
   ```

4. **Open in browser**
   Navigate to `http://localhost:3000` in your web browser

## Usage

### Getting Started

1. **Join a Room**
   - Enter a room ID (e.g., "room123")
   - Click "Join Room"
   - Wait for another user to join the same room

2. **Establish WebRTC Connection**
   - Once both users are in the room, click "Connect WebRTC"
   - Wait for the connection to establish

3. **Load YouTube Video**
   - Paste a YouTube URL in the input field
   - Click "Load Video"
   - The video will appear in the player

4. **Sync with Partner**
   - Click "Sync with Partner" to enable synchronization
   - Both users' players will now stay in sync

5. **Chat**
   - Type messages in the chat input
   - Messages are sent via WebRTC data channel
   - Fallback to Socket.io if WebRTC fails

### How It Works

- **Signaling Server**: Handles WebRTC offer/answer exchange and ICE candidates
- **Peer Connection**: Direct WebRTC connection between two users
- **Data Channel**: Low-latency chat and player state synchronization
- **YouTube Sync**: Monitors player state changes and syncs between peers
- **Fallback System**: Automatic fallback to Socket.io when WebRTC fails

## File Structure

```
TogetherYT/
├── server.js              # Node.js signaling server
├── package.json           # Dependencies and scripts
├── public/                # Frontend files
│   ├── index.html        # Main HTML page
│   ├── style.css         # CSS styling
│   └── script.js         # Frontend JavaScript
└── README.md             # This file
```

## Configuration

### Server Configuration

The server runs on port 3000 by default. You can change this by setting the `PORT` environment variable:

```bash
PORT=8080 npm start
```

### WebRTC Configuration

The app uses Google's public STUN servers for NAT traversal. You can modify the ICE servers in `script.js`:

```javascript
const configuration = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
        // Add your own TURN servers here if needed
    ]
};
```

## Troubleshooting

### Common Issues

1. **WebRTC Connection Fails**
   - Check if both users are behind restrictive firewalls
   - Ensure STUN servers are accessible
   - Try refreshing the page and reconnecting

2. **YouTube Player Not Loading**
   - Verify the YouTube URL is valid
   - Check browser console for errors
   - Ensure YouTube IFrame API is loading

3. **Chat Not Working**
   - Check if WebRTC connection is established
   - Look for fallback mode indicator
   - Verify Socket.io connection

4. **Sync Issues**
   - Ensure both users have clicked "Sync with Partner"
   - Check network latency between users
   - Verify WebRTC connection status

### Browser Compatibility

- **Chrome**: Full support
- **Firefox**: Full support
- **Safari**: Full support (macOS 11+)
- **Edge**: Full support
- **Mobile browsers**: Limited support, may require HTTPS

## Development

### Running in Development Mode

```bash
npm run dev
```

This will start the server with nodemon for automatic restarts during development.

### Adding Features

- **New Chat Features**: Modify the data channel message handling in `script.js`
- **Additional Sync Options**: Extend the player state synchronization logic
- **UI Improvements**: Update the CSS and HTML files
- **Server Enhancements**: Add new Socket.io events in `server.js`

## Security Considerations

- The app uses public STUN servers (no authentication required)
- WebRTC connections are peer-to-peer (no server involvement in media)
- Chat messages are sent directly between peers
- Consider implementing TURN servers for production use

## License

MIT License - feel free to use and modify as needed.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## Support

For issues or questions:
- Check the troubleshooting section above
- Review browser console for error messages
- Ensure all dependencies are properly installed
- Verify network connectivity and firewall settings

---

**Note**: This application is designed for educational and personal use. Ensure compliance with YouTube's Terms of Service and applicable laws when using this application.
