#!/bin/bash

# Function to handle cleanup on exit
cleanup() {
    echo "Stopping all services..."
    kill $(jobs -p)
    exit
}

# Trap SIGINT (Ctrl+C) and call cleanup
trap cleanup SIGINT

echo "Starting Backend..."
(
    # Ensure we are in the project root
    if [ ! -d "backend/venv" ]; then
        echo "Creating virtual environment..."
        python3 -m venv backend/venv
        source backend/venv/bin/activate
        echo "Installing dependencies..."
        pip install -r backend/requirements.txt
    else
        source backend/venv/bin/activate
    fi
    # Run uvicorn from root so 'backend' is treated as a package
    # This allows relative imports like 'from .routers import ...' to work
    export PYTHONPATH=$PYTHONPATH:$(pwd)
    uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
) &

# Wait a moment for backend to initialize
sleep 2

echo "Starting Frontend..."
npm run dev

# Wait for all background processes
wait
