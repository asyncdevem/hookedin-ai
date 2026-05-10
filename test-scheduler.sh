#!/bin/bash

# Test script to verify scheduler setup
# Run this to test if your scheduler endpoint works

APP_URL="https://hookedin-coral.vercel.app"
CRON_SECRET="dove-in-the-garden"

echo "Testing scheduler endpoints..."
echo ""

# Test 1: Check endpoint
echo "1. Testing check endpoint..."
response=$(curl -s -X GET "$APP_URL/api/schedule/check" \
  -H "Authorization: Bearer $CRON_SECRET")

echo "Response: $response"
echo ""

# Test 2: Process endpoint
echo "2. Testing process endpoint..."
response=$(curl -s -X POST "$APP_URL/api/schedule/process" \
  -H "Authorization: Bearer $CRON_SECRET" \
  -H "Content-Type: application/json")

echo "Response: $response"
echo ""

echo "✅ If you see JSON responses above, your scheduler is working!"
echo "❌ If you see errors, check:"
echo "   - Is your app deployed to Vercel?"
echo "   - Is CRON_SECRET correct in .env?"
echo "   - Are the API routes deployed?"
