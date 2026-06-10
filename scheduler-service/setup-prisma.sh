#!/bin/bash

# This script creates a symlink to the main Prisma schema
# Run this after npm install

echo "Setting up Prisma schema symlink..."

# Remove existing prisma directory if it exists
if [ -d "prisma" ]; then
  rm -rf prisma
fi

# Create symlink to parent prisma directory
ln -s ../prisma prisma

echo "✓ Prisma schema symlink created"
echo "Now run: npx prisma generate"
