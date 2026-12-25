-- Three-plan pricing model, monthly generation/scheduling counters,
-- media retention warning tracking, user notifications, and mobile email-verification auth.
-- NOTE: Legacy columns (credits_remaining, credits_total, credits_reset_date,
-- pricing_config.credits, quarterly_price, biannual_price, etc.) are intentionally preserved.

-- 1. New columns on users
ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "ai_generations_used" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "ai_generations_reset_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "scheduled_posts_reset_at" TIMESTAMP(3);

-- 2. New column & index on media_library
ALTER TABLE "media_library"
  ADD COLUMN IF NOT EXISTS "retention_warning_sent_at" TIMESTAMP(6);

CREATE INDEX IF NOT EXISTS "idx_media_user_warning"
  ON "media_library" ("user_id", "retention_warning_sent_at");

-- 3. New table: mobile_verification_codes
CREATE TABLE IF NOT EXISTS "mobile_verification_codes" (
  "id" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "code_hash" TEXT NOT NULL,
  "expires_at" TIMESTAMP(6) NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "consumed_at" TIMESTAMP(6),
  "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "mobile_verification_codes_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "idx_mobile_codes_email_created"
  ON "mobile_verification_codes" ("email", "created_at" DESC);

-- 4. New table: mobile_sessions
CREATE TABLE IF NOT EXISTS "mobile_sessions" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "device_name" TEXT NOT NULL,
  "refresh_token_hash" TEXT NOT NULL,
  "previous_refresh_token_hash" TEXT,
  "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "last_used_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expires_at" TIMESTAMP(6) NOT NULL,
  "revoked_at" TIMESTAMP(6),
  CONSTRAINT "mobile_sessions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "mobile_sessions_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "mobile_sessions_refresh_token_hash_key"
  ON "mobile_sessions" ("refresh_token_hash");

CREATE INDEX IF NOT EXISTS "idx_mobile_sessions_user"
  ON "mobile_sessions" ("user_id");

CREATE INDEX IF NOT EXISTS "idx_mobile_sessions_prev_hash"
  ON "mobile_sessions" ("previous_refresh_token_hash");

-- 5. New table: user_notifications
CREATE TABLE IF NOT EXISTS "user_notifications" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "metadata" TEXT,
  "read_at" TIMESTAMP(6),
  "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "user_notifications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "user_notifications_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "idx_user_notifications_user"
  ON "user_notifications" ("user_id", "read_at", "created_at" DESC);

-- 6. Migrate legacy user tiers to free | pro | business (preserve end dates)
--    free -> free; byok, starter, pro -> pro; business, team, enterprise -> business
UPDATE "users"
SET
  "subscription_tier" = CASE LOWER(COALESCE("subscription_tier", 'free'))
    WHEN 'byok' THEN 'pro'
    WHEN 'starter' THEN 'pro'
    WHEN 'pro' THEN 'pro'
    WHEN 'business' THEN 'business'
    WHEN 'team' THEN 'business'
    WHEN 'enterprise' THEN 'business'
    ELSE 'free'
  END,
  "ai_generations_used" = 0,
  "scheduled_posts_count" = 0,
  "ai_generations_reset_at" = date_trunc('month', (NOW() AT TIME ZONE 'UTC')) + INTERVAL '1 month',
  "scheduled_posts_reset_at" = date_trunc('month', (NOW() AT TIME ZONE 'UTC')) + INTERVAL '1 month';

-- Normalize active billing periods on users (preserve history on payment_proofs)
UPDATE "users"
SET "billing_period" = CASE LOWER(COALESCE("billing_period", 'monthly'))
  WHEN 'yearly' THEN 'yearly'
  WHEN 'annual' THEN 'yearly'
  WHEN 'annually' THEN 'yearly'
  WHEN '12months' THEN 'yearly'
  ELSE 'monthly'
END;

-- 7. Migrate legacy coupon tiers
UPDATE "coupons"
SET "tier" = CASE LOWER("tier")
  WHEN 'byok' THEN 'pro'
  WHEN 'starter' THEN 'pro'
  WHEN 'pro' THEN 'pro'
  WHEN 'business' THEN 'business'
  WHEN 'team' THEN 'business'
  WHEN 'enterprise' THEN 'business'
  ELSE 'pro'
END;

-- 8. Deactivate retired pricing_config rows and seed/update finalized 3-plan prices
UPDATE "pricing_config"
SET "is_active" = false, "updated_at" = NOW()
WHERE LOWER("tier") NOT IN ('free', 'pro', 'business');

-- quarterly_price/biannual_price are NOT NULL on databases created with an older
-- `db push`, so they must be supplied (flat per-month: 3x and 6x monthly).
INSERT INTO "pricing_config" ("id", "tier", "price", "credits", "monthly_price", "quarterly_price", "biannual_price", "annual_price", "monthly_credits", "is_active", "created_at", "updated_at")
VALUES
  ('plan_free', 'free', 0, 15, 0, 0, 0, 0, 15, true, NOW(), NOW()),
  ('plan_pro', 'pro', 10, 150, 10, 30, 60, 100, 150, true, NOW(), NOW()),
  ('plan_business', 'business', 20, 500, 20, 60, 120, 200, 500, true, NOW(), NOW())
ON CONFLICT ("tier") DO UPDATE SET
  "price" = EXCLUDED."price",
  "credits" = EXCLUDED."credits",
  "monthly_price" = EXCLUDED."monthly_price",
  "quarterly_price" = EXCLUDED."quarterly_price",
  "biannual_price" = EXCLUDED."biannual_price",
  "annual_price" = EXCLUDED."annual_price",
  "monthly_credits" = EXCLUDED."monthly_credits",
  "is_active" = true,
  "updated_at" = NOW();

-- 9. Update linkedin_account_limits for the 3-plan model
DELETE FROM "linkedin_account_limits" WHERE LOWER("tier") NOT IN ('free', 'pro', 'business');

INSERT INTO "linkedin_account_limits" ("id", "tier", "max_accounts", "description", "created_at", "updated_at")
VALUES
  ('limit_free', 'free', 1, 'Free plan: 1 LinkedIn account', NOW(), NOW()),
  ('limit_pro', 'pro', 5, 'Pro plan: 5 LinkedIn accounts', NOW(), NOW()),
  ('limit_business', 'business', 20, 'Business plan: 20 LinkedIn accounts', NOW(), NOW())
ON CONFLICT ("tier") DO UPDATE SET
  "max_accounts" = EXCLUDED."max_accounts",
  "description" = EXCLUDED."description",
  "updated_at" = NOW();
