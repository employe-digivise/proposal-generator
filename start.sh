#!/bin/bash
# start.sh — One-command startup: server + ngrok tunnel
# Usage: bash start.sh
# Requires: node, ngrok (already authenticated)

set -e

PORT=${PORT:-3000}
PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"

echo ""
echo "🚀 Starting Proposal Generator + ngrok tunnel..."
echo "   Project: $PROJECT_DIR"
echo ""

# Start the Node server in background
node "$PROJECT_DIR/server.js" &
SERVER_PID=$!
echo "✅ Server started (PID: $SERVER_PID)"

# Wait a moment for server to be ready
sleep 1

# Start ngrok tunnel (foreground — shows URL in terminal)
echo "🌐 Starting ngrok tunnel on port $PORT..."
echo "   ↓ Copy the HTTPS URL below and paste into Lovable ↓"
echo ""
ngrok http $PORT
