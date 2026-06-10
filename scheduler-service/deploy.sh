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

echo "🔗 Setting up Prisma..."
if [ ! -L "prisma" ]; then
    ln -sf ../prisma prisma
fi

echo "⚙️  Generating Prisma Client..."
npx prisma generate --schema=../prisma/schema.prisma

echo "🔨 Building TypeScript..."
npm run build

echo "🔄 Restarting PM2 service..."
pm2 reload ecosystem.config.cjs --update-env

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
