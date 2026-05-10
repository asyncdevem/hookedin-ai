-- Migration: Add subscription fields to users table
-- Note: These fields are already in the schema, this migration ensures they exist

-- Add subscription fields if they don't exist (PostgreSQL syntax)
DO $$ 
BEGIN
    -- Add subscriptionTier if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'users' AND column_name = 'subscription_tier'
    ) THEN
        ALTER TABLE "users" ADD COLUMN "subscription_tier" TEXT NOT NULL DEFAULT 'free';
    END IF;

    -- Add subscriptionStatus if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'users' AND column_name = 'subscription_status'
    ) THEN
        ALTER TABLE "users" ADD COLUMN "subscription_status" TEXT NOT NULL DEFAULT 'inactive';
    END IF;

    -- Add subscriptionEndsAt if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'users' AND column_name = 'subscription_ends_at'
    ) THEN
        ALTER TABLE "users" ADD COLUMN "subscription_ends_at" TIMESTAMP(3);
    END IF;

    -- Add stripeCustomerId if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'users' AND column_name = 'stripe_customer_id'
    ) THEN
        ALTER TABLE "users" ADD COLUMN "stripe_customer_id" TEXT;
    END IF;

    -- Add stripeSubscriptionId if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'users' AND column_name = 'stripe_subscription_id'
    ) THEN
        ALTER TABLE "users" ADD COLUMN "stripe_subscription_id" TEXT;
    END IF;
END $$;

-- Update existing users to have default free tier
UPDATE "users" 
SET "subscription_tier" = 'free', 
    "subscription_status" = 'inactive'
WHERE "subscription_tier" IS NULL OR "subscription_status" IS NULL;
