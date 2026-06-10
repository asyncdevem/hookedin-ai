#!/bin/bash

# HookedIn Scheduler Service - Quick Install Script
# This script sets up the scheduler service on your server

set -e

echo "========================================="
echo "HookedIn Scheduler Service - Installation"
echo "========================================="
echo ""

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed"
    echo "Please install Node.js 20+ first: https://nodejs.org/"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js version $NODE_VERSION is too old"
    echo "Please upgrade to Node.js 20+"
    exit 1
fi

echo "✓ Node.js $(node -v) detected"
echo ""

# Install dependencies
echo "📦 Installing dependencies..."
npm install
echo "✓ Dependencies installed"
echo ""

# Setup Prisma
echo "🔗 Setting up Prisma schema..."
if [ -f "setup-prisma.sh" ]; then
    chmod +x setup-prisma.sh
    ./setup-prisma.sh
else
    # Manual symlink
    if [ ! -d "prisma" ]; then
        ln -s ../prisma prisma
        echo "✓ Prisma schema symlink created"
    fi
fi

# Generate Prisma Client
echo "⚙️  Generating Prisma Client..."
npx prisma generate
echo "✓ Prisma Client generated"
echo ""

# Create .env if it doesn't exist
if [ ! -f ".env" ]; then
    echo "📝 Creating .env file..."
    cp .env.example .env
    echo "✓ .env file created"
    echo ""
    echo "⚠️  IMPORTANT: Edit .env with your DATABASE_URL before starting!"
    echo ""
fi

# Build TypeScript
echo "🔨 Building TypeScript..."
npm run build
echo "✓ TypeScript compiled"
echo ""

# Create logs directory
mkdir -p logs
echo "✓ Logs directory created"
echo ""

echo "========================================="
echo "✅ Installation Complete!"
echo "========================================="
echo ""
echo "Next steps:"
echo ""
echo "1. Edit .env file with your configuration:"
echo "   nano .env"
echo ""
echo "2. Test the scheduler:"
echo "   npm run scheduler:test"
echo ""
echo "3. Start in development mode:"
echo "   npm run dev"
echo ""
echo "4. Or start in production with PM2:"
echo "   npm install -g pm2"
echo "   pm2 start pm2.config.js"
echo "   pm2 save"
echo "   pm2 startup"
echo ""
echo "For detailed deployment instructions, see DEPLOYMENT.md"
echo ""
