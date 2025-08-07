#!/bin/bash

# NATS CLI Messenger Startup Script

echo "🚀 Starting NATS CLI Messenger..."
echo ""

# Check if NATS server is running
if ! nc -z localhost 4222 2>/dev/null; then
    echo "⚠️  NATS server not detected on localhost:4222"
    echo "   Starting NATS server with Docker..."
    echo ""

    # Try to start NATS with Docker
    if command -v docker &> /dev/null; then
        docker run -d -p 4222:4222 --name nats-messenger nats:latest
        echo "✅ NATS server started"
        sleep 2
    else
        echo "❌ Docker not found. Please install Docker or start NATS server manually:"
        echo "   docker run -p 4222:4222 nats:latest"
        exit 1
    fi
else
    echo "✅ NATS server detected"
fi

echo ""
echo "📡 Ready to start messaging!"
echo ""
echo "Usage examples:"
echo "  ./nats-messenger chat -u your-username"
echo "  ./nats-messenger send -u your-username -m 'Hello world!'"
echo "  ./nats-messenger listen -u observer"
echo ""
