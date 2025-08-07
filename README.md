# NATS CLI Messenger

A real-time command-line messaging application built with Node.js, TypeScript, and NATS.

## Features

- 🚀 **Real-time messaging** with NATS publish-subscribe
- 💬 **Multiple chat channels** support
- 📬 **Direct messaging** between users
- 🎯 **Interactive CLI** with rich command interface
- 🔄 **Auto-reconnection** and connection status monitoring
- 🎨 **Colorized output** for better user experience
- 🛡️ **Input validation** and error handling
- 📡 **Multiple NATS server** support

## Installation

### Prerequisites

- Node.js (v16 or higher)
- NATS Server running (see [NATS Installation Guide](https://docs.nats.io/running-a-nats-service/introduction/installation))

### Setup

1. **Clone or create the project:**
   ```bash
   mkdir nats-cli-messenger
   cd nats-cli-messenger
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Build the project:**
   ```bash
   npm run build
   ```

4. **Install globally (optional):**
   ```bash
   npm install -g .
   ```

## Usage

### Starting NATS Server

First, start a NATS server:
```bash
# Using Docker
docker run -p 4222:4222 nats:latest

# Or using binary (if installed)
nats-server
```

### Running the Messenger

#### Interactive Chat Mode

Start an interactive chat session:
```bash
# Basic usage
nats-messenger chat -u alice

# With custom server and channel
nats-messenger chat -u bob -s localhost:4222 -ch general

# With NATS authentication
nats-messenger chat -u charlie --user myuser --pass mypass
```

**Interactive Commands:**
- `message` - Send message to current channel
- `/join <channel>` - Join a channel
- `/leave <channel>` - Leave a channel  
- `/switch <channel>` - Switch active channel
- `/dm <user> <message>` - Send direct message
- `/whoami` - Show current user info
- `/channel` - Show current channel
- `/clear` - Clear screen
- `/help` - Show help
- `/quit` - Exit application

#### Send Single Message

Send a message and exit:
```bash
# Send to channel
nats-messenger send -u alice -m "Hello world!" -ch general

# Send direct message
nats-messenger send -u alice -m "Hi there!" -r bob
```

#### Listen Mode

Listen to messages without sending:
```bash
# Listen to multiple channels
nats-messenger listen -u observer -ch general,random,support

# Listen with custom server
nats-messenger listen -u listener -s localhost:4222 -ch general
```

#### Server Information

Check NATS server connectivity:
```bash
nats-messenger info -s localhost:4222
```

## Configuration

### Environment Variables

You can set default values using environment variables:
```bash
export NATS_SERVER=localhost:4222
export NATS_USER=myuser
export NATS_PASS=mypass
```

### Command Line Options

| Option | Description | Default |
|--------|-------------|---------|
| `-s, --server` | NATS server URL | `localhost:4222` |
| `-u, --username` | Username for chat | Required |
| `-ch, --channel` | Initial channel | `general` |
| `-r, --recipient` | Direct message recipient | - |
| `-m, --message` | Message content | - |
| `--user` | NATS auth username | - |
| `--pass` | NATS auth password | - |
| `--token` | NATS auth token | - |

## Architecture

### Project Structure
```
src/
├── types/          # TypeScript type definitions
├── utils/          # Utility functions and helpers
├── services/       # Core service implementations
│   ├── nats-service.ts    # NATS messaging service
│   └── cli-interface.ts   # CLI interaction service
└── index.ts        # Main application entry point
```

### Key Components

1. **NATSMessagingService** - Handles NATS connection, pub/sub, and message routing
2. **CLIInterface** - Manages user interaction and command processing
3. **Type System** - Comprehensive TypeScript types for messages and users
4. **Utilities** - Helper functions for validation, formatting, and colors

### Message Flow

1. User types message in CLI
2. Message is validated and formatted
3. Published to NATS subject (e.g., `chat.channel.general`)
4. NATS distributes to all subscribers
5. Subscribers receive and display the message

### NATS Subject Structure

- **Channel messages**: `chat.channel.{channelName}`
- **Direct messages**: `chat.direct.{username}`
- **System messages**: `chat.system.{type}`

## Examples

### Multi-User Chat Session

Terminal 1 (Alice):
```bash
nats-messenger chat -u alice
# Alice joins #general and can start chatting
```

Terminal 2 (Bob):
```bash
nats-messenger chat -u bob
# Bob joins #general and sees Alice's messages
```

Terminal 3 (Charlie - Listener):
```bash
nats-messenger listen -u charlie -ch general,support
# Charlie observes messages in multiple channels
```

### Automated Messaging

```bash
# Send automated notifications
nats-messenger send -u system -m "Server maintenance in 5 minutes" -ch announcements

# Send direct alerts
nats-messenger send -u monitor -m "CPU usage high" -r admin
```

## Development

### Building
```bash
npm run build
```

### Development Mode
```bash
npm run dev
```

### Watch Mode
```bash
npm run watch
```

### Testing the Application

1. Start NATS server
2. Open multiple terminals
3. Run different instances with different usernames
4. Test various commands and message types

## Troubleshooting

### Common Issues

1. **Connection Failed**
   - Ensure NATS server is running
   - Check server URL and port
   - Verify authentication credentials

2. **Messages Not Appearing**
   - Confirm you're subscribed to the channel
   - Check username spelling in direct messages
   - Verify NATS server is routing messages

3. **Invalid Username/Channel**
   - Usernames: 3-20 chars, alphanumeric with `-_`
   - Channels: 3-50 chars, alphanumeric with `-_.`

### Debug Mode

For detailed logging, you can modify the NATS configuration to enable debug mode in the source code.

## License

MIT License - feel free to use and modify as needed.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## Related Links

- [NATS.io](https://nats.io) - Official NATS documentation
- [NATS.js Client](https://github.com/nats-io/nats.js) - Node.js NATS client
- [Commander.js](https://github.com/tj/commander.js) - CLI framework
