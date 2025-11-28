#!/bin/bash

echo "🛑 Stopping all running services..."

# Kill all related processes
pkill -f "start.sh" 2>/dev/null
pkill -f "uvicorn" 2>/dev/null
pkill -f "npm run dev" 2>/dev/null
pkill -f "vite" 2>/dev/null

# Wait a moment for processes to stop
sleep 2

echo "✅ All services stopped"
echo ""
echo "🚀 Starting services..."
echo ""

# Start the application
./start.sh
