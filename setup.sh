#!/bin/bash
# TaskFlow Setup Script
# Run this ONCE after cloning, before docker compose up

set -e

echo "======================================"
echo "  TaskFlow — Initial Setup"
echo "======================================"

# Check Docker
if ! command -v docker &> /dev/null; then
  echo "❌ Docker is not installed. Please install Docker Desktop first."
  exit 1
fi
echo "✅ Docker found: $(docker --version)"

# Check Docker Compose
if ! docker compose version &> /dev/null; then
  echo "❌ Docker Compose v2 not found. Please update Docker Desktop."
  exit 1
fi
echo "✅ Docker Compose found: $(docker compose version)"

# Create .env if missing
if [ ! -f .env ]; then
  cp .env.example .env
  echo "✅ Created .env from .env.example"
else
  echo "ℹ️  .env already exists, skipping"
fi

# Regenerate go.sum (requires Go installed locally)
if command -v go &> /dev/null; then
  echo "✅ Go found: $(go version)"
  echo "📦 Running go mod tidy to regenerate go.sum..."
  cd backend && go mod tidy && cd ..
  echo "✅ go.sum regenerated"
else
  echo "⚠️  Go is not installed locally — go.sum will be regenerated inside Docker during build."
  echo "   This is fine! Docker has Go installed. Continuing..."
fi

echo ""
echo "======================================"
echo "  Starting TaskFlow..."
echo "======================================"
echo ""

docker compose up --build

echo ""
echo "======================================"
echo "  TaskFlow is running!"
echo "======================================"
echo ""
echo "  Frontend:  http://localhost:3000"
echo "  Backend:   http://localhost:8080"
echo "  Health:    http://localhost:8080/health"
echo ""
echo "  Test login:"
echo "  Email:     test@example.com"
echo "  Password:  password123"
echo ""
