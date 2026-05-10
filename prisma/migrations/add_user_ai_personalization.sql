-- Migration: Add AI Personalization Fields to Users
-- This migration adds fields for customizing AI-generated content

ALTER TABLE users
ADD COLUMN IF NOT EXISTS personality VARCHAR(50),
ADD COLUMN IF NOT EXISTS system_prompt TEXT,
ADD COLUMN IF NOT EXISTS bio TEXT,
ADD COLUMN IF NOT EXISTS expertise VARCHAR(500),
ADD COLUMN IF NOT EXISTS target_audience VARCHAR(255),
ADD COLUMN IF NOT EXISTS writing_style TEXT,
ADD COLUMN IF NOT EXISTS key_topics TEXT;

-- Add comments for documentation
COMMENT ON COLUMN users.personality IS 'User content personality type (thought_leader, storyteller, educator, etc.)';
COMMENT ON COLUMN users.system_prompt IS 'Custom system prompt for AI generation';
COMMENT ON COLUMN users.bio IS 'Professional bio for context';
COMMENT ON COLUMN users.expertise IS 'Comma-separated areas of expertise';
COMMENT ON COLUMN users.target_audience IS 'Target audience description';
COMMENT ON COLUMN users.writing_style IS 'Preferred writing style description';
COMMENT ON COLUMN users.key_topics IS 'Key topics user wants to cover';
