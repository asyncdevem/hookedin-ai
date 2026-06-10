#!/bin/bash

# HookedIn Scheduler Service - Deployment Script
# This script is run automatically by GitHub Actions on push to main

set -e

echo "========================================="
echo "Deploying HookedIn Scheduler Service"
echo "========================================="
echo ""

# We're already in scheduler-service directory
echo "📦 Installing dependencies..."
npm ci

echo "🔗 Setting up Prisma symlink..."
# Remove existing symlink/directory if it exists
rm -rf prisma
# Create symlink to parent prisma directory
ln -sf ../prisma prisma

echo "⚙️  Generating Prisma Client..."
# Generate Prisma Client (will use symlinked schema)
npx prisma generate

echo "🔨 Building TypeScript..."
npm run build

echo "🔄 Restarting PM2 service..."
# Try to reload, if service doesn't exist, start it
pm2 reload ecosystem.config.cjs --update-env || pm2 start ecosystem.config.cjs

echo ""
echo "========================================="
echo "✅ Deployment Complete!"
echo "========================================="
echo ""
echo "Service status:"
pm2 status hookedin-scheduler

echo ""
echo "Recent logs:"
pm2 logs hookedin-scheduler --lines 20 --nostream
