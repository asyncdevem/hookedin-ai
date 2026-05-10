-- Migration: Add Credits System to Users
-- This migration adds credit tracking fields for the subscription system

ALTER TABLE users
ADD COLUMN IF NOT EXISTS credits_remaining INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS credits_total INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS credits_reset_date TIMESTAMP,
ADD COLUMN IF NOT EXISTS subscription_start_date TIMESTAMP,
ADD COLUMN IF NOT EXISTS subscription_end_date TIMESTAMP;

-- Update existing users based on their subscription tier
UPDATE users
SET 
  credits_total = CASE subscription_tier
    WHEN 'free' THEN 10
    WHEN 'starter' THEN 100
    WHEN 'pro' THEN 300
    WHEN 'business' THEN 750
    ELSE 0
  END,
  credits_remaining = CASE subscription_tier
    WHEN 'free' THEN 10
    WHEN 'starter' THEN 100
    WHEN 'pro' THEN 300
    WHEN 'business' THEN 750
    ELSE 0
  END,
  credits_reset_date = CASE 
    WHEN subscription_tier != 'free' THEN (CURRENT_TIMESTAMP + INTERVAL '30 days')
    ELSE NULL
  END,
  subscription_start_date = CASE
    WHEN subscription_tier != 'free' THEN created_at
    ELSE NULL
  END
WHERE credits_total IS NULL OR credits_total = 0;

-- Create index for efficient credit queries
CREATE INDEX IF NOT EXISTS idx_users_credits_reset ON users(credits_reset_date);
CREATE INDEX IF NOT EXISTS idx_users_subscription_tier ON users(subscription_tier);
