-- Add linkedin_account_id to posts table
ALTER TABLE posts 
ADD COLUMN linkedin_account_id TEXT;

-- Add foreign key constraint
ALTER TABLE posts 
ADD CONSTRAINT fk_posts_linkedin_account 
FOREIGN KEY (linkedin_account_id) 
REFERENCES linkedin_accounts(id) 
ON DELETE SET NULL;

-- Add index for filtering
CREATE INDEX idx_posts_linkedin_account ON posts(linkedin_account_id);

-- Add composite index for user + account filtering
CREATE INDEX idx_posts_user_account ON posts(user_id, linkedin_account_id);

-- Add linkedin_account_id to scheduled_posts table
ALTER TABLE scheduled_posts 
ADD COLUMN linkedin_account_id TEXT;

-- Add foreign key constraint
ALTER TABLE scheduled_posts 
ADD CONSTRAINT fk_scheduled_posts_linkedin_account 
FOREIGN KEY (linkedin_account_id) 
REFERENCES linkedin_accounts(id) 
ON DELETE SET NULL;

-- Add index for filtering
CREATE INDEX idx_scheduled_posts_linkedin_account ON scheduled_posts(linkedin_account_id);

-- Add composite index for user + account filtering
CREATE INDEX idx_scheduled_posts_user_account ON scheduled_posts(user_id, linkedin_account_id);
