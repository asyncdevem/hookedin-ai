-- CreateTable: post_analytics
-- Stores LinkedIn post performance metrics
CREATE TABLE "post_analytics" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "scheduled_post_id" TEXT,
    "linkedin_post_id" TEXT NOT NULL,
    "post_url" TEXT,
    "post_content_preview" TEXT,
    "posted_at" TIMESTAMP NOT NULL,
    
    -- Engagement metrics
    "impressions" INTEGER DEFAULT 0,
    "clicks" INTEGER DEFAULT 0,
    "likes" INTEGER DEFAULT 0,
    "comments" INTEGER DEFAULT 0,
    "shares" INTEGER DEFAULT 0,
    "engagement_rate" DOUBLE PRECISION DEFAULT 0,
    
    -- Additional metadata
    "post_type" TEXT,
    "has_media" BOOLEAN DEFAULT FALSE,
    "media_type" TEXT,
    
    -- Tracking
    "last_synced_at" TIMESTAMP,
    "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "post_analytics_pkey" PRIMARY KEY ("id")
);

-- Create index on user_id for faster queries
CREATE INDEX "post_analytics_user_id_idx" ON "post_analytics"("user_id");

-- Create index on linkedin_post_id for faster lookups
CREATE INDEX "post_analytics_linkedin_post_id_idx" ON "post_analytics"("linkedin_post_id");

-- Create index on posted_at for time-based queries
CREATE INDEX "post_analytics_posted_at_idx" ON "post_analytics"("posted_at" DESC);

-- Add foreign key constraint
ALTER TABLE "post_analytics" ADD CONSTRAINT "post_analytics_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Add optional foreign key to scheduled_posts
ALTER TABLE "post_analytics" ADD CONSTRAINT "post_analytics_scheduled_post_id_fkey" FOREIGN KEY ("scheduled_post_id") REFERENCES "scheduled_posts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
