-- Multi-Period Pricing Migration
-- This migration updates the pricing structure to support multiple billing periods

-- Step 1: Add new pricing columns to pricing_config
ALTER TABLE "pricing_config" 
ADD COLUMN IF NOT EXISTS "monthly_price" FLOAT,
ADD COLUMN IF NOT EXISTS "quarterly_price" FLOAT,
ADD COLUMN IF NOT EXISTS "biannual_price" FLOAT,
ADD COLUMN IF NOT EXISTS "annual_price" FLOAT,
ADD COLUMN IF NOT EXISTS "monthly_credits" INTEGER;

-- Step 2: Migrate existing data
-- Copy existing price to monthly_price and calculate multi-period prices
UPDATE "pricing_config" 
SET 
  "monthly_price" = "price",
  "quarterly_price" = "price" * 3,
  "biannual_price" = "price" * 6,
  "annual_price" = "price" * 12,
  "monthly_credits" = "credits"
WHERE "monthly_price" IS NULL;

-- Step 3: Add BYOK tier if it doesn't exist
INSERT INTO "pricing_config" (
  "id",
  "tier",
  "monthly_price",
  "quarterly_price",
  "biannual_price",
  "annual_price",
  "monthly_credits",
  "price",
  "credits",
  "is_active",
  "created_at",
  "updated_at"
)
VALUES (
  gen_random_uuid(),
  'byok',
  5.0,
  15.0,
  30.0,
  60.0,
  999999, -- Represents unlimited
  5.0,
  999999,
  true,
  NOW(),
  NOW()
)
ON CONFLICT (tier) DO NOTHING;

-- Step 4: Update existing tiers with new pricing structure
UPDATE "pricing_config"
SET
  "monthly_price" = 0,
  "quarterly_price" = 0,
  "biannual_price" = 0,
  "annual_price" = 0,
  "monthly_credits" = 10,
  "price" = 0,
  "credits" = 10,
  "updated_at" = NOW()
WHERE "tier" = 'free';

UPDATE "pricing_config"
SET
  "monthly_price" = 9,
  "quarterly_price" = 27,
  "biannual_price" = 54,
  "annual_price" = 108,
  "monthly_credits" = 150,
  "price" = 9,
  "credits" = 150,
  "updated_at" = NOW()
WHERE "tier" = 'starter';

UPDATE "pricing_config"
SET
  "monthly_price" = 19,
  "quarterly_price" = 57,
  "biannual_price" = 114,
  "annual_price" = 228,
  "monthly_credits" = 300,
  "price" = 19,
  "credits" = 300,
  "updated_at" = NOW()
WHERE "tier" = 'pro';

UPDATE "pricing_config"
SET
  "monthly_price" = 39,
  "quarterly_price" = 117,
  "biannual_price" = 234,
  "annual_price" = 468,
  "monthly_credits" = 750,
  "price" = 39,
  "credits" = 750,
  "updated_at" = NOW()
WHERE "tier" = 'business';

-- Step 5: Add billing_period and scheduling_limit to users table
ALTER TABLE "users"
ADD COLUMN IF NOT EXISTS "billing_period" VARCHAR(20) DEFAULT 'monthly',
ADD COLUMN IF NOT EXISTS "scheduling_limit" INTEGER,
ADD COLUMN IF NOT EXISTS "scheduled_posts_count" INTEGER DEFAULT 0;

-- Step 6: Set scheduling limits based on tier
UPDATE "users"
SET "scheduling_limit" = CASE
  WHEN "subscription_tier" = 'free' THEN 10
  WHEN "subscription_tier" = 'byok' THEN 50
  WHEN "subscription_tier" = 'starter' THEN 50
  WHEN "subscription_tier" = 'pro' THEN 999999 -- Unlimited
  WHEN "subscription_tier" = 'business' THEN 999999 -- Unlimited
  ELSE 0
END
WHERE "scheduling_limit" IS NULL;

-- Step 7: Create index for billing_period
CREATE INDEX IF NOT EXISTS "idx_users_billing_period" ON "users"("billing_period");
CREATE INDEX IF NOT EXISTS "idx_users_tier_period" ON "users"("subscription_tier", "billing_period");

-- Step 8: Add constraint to ensure valid billing periods
ALTER TABLE "users"
ADD CONSTRAINT "users_billing_period_check" 
CHECK ("billing_period" IN ('monthly', 'quarterly', 'biannually', 'annually'))
NOT VALID;

-- Step 9: Validate the constraint
ALTER TABLE "users" VALIDATE CONSTRAINT "users_billing_period_check";

-- Step 10: Make new columns NOT NULL after data migration
ALTER TABLE "pricing_config"
ALTER COLUMN "monthly_price" SET NOT NULL,
ALTER COLUMN "quarterly_price" SET NOT NULL,
ALTER COLUMN "biannual_price" SET NOT NULL,
ALTER COLUMN "annual_price" SET NOT NULL,
ALTER COLUMN "monthly_credits" SET NOT NULL;

-- Step 11: Add comments for documentation
COMMENT ON COLUMN "pricing_config"."monthly_price" IS 'Price per month for monthly billing';
COMMENT ON COLUMN "pricing_config"."quarterly_price" IS 'Total price for 3-month billing period';
COMMENT ON COLUMN "pricing_config"."biannual_price" IS 'Total price for 6-month billing period';
COMMENT ON COLUMN "pricing_config"."annual_price" IS 'Total price for 12-month billing period';
COMMENT ON COLUMN "pricing_config"."monthly_credits" IS 'Credits allocated per month (999999 = unlimited)';
COMMENT ON COLUMN "users"."billing_period" IS 'User billing period: monthly, quarterly, biannually, or annually';
COMMENT ON COLUMN "users"."scheduling_limit" IS 'Maximum scheduled posts per month (999999 = unlimited)';
COMMENT ON COLUMN "users"."scheduled_posts_count" IS 'Current count of scheduled posts this month';
