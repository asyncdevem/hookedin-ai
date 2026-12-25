CREATE TABLE "mcp_oauth_clients" (
    "id" TEXT NOT NULL,
    "client_id" TEXT NOT NULL,
    "client_secret_hash" TEXT,
    "client_name" TEXT NOT NULL,
    "redirect_uris" TEXT[] NOT NULL,
    "grant_types" TEXT[] NOT NULL DEFAULT ARRAY['authorization_code','refresh_token']::TEXT[],
    "response_types" TEXT[] NOT NULL DEFAULT ARRAY['code']::TEXT[],
    "scopes" TEXT[] NOT NULL DEFAULT ARRAY['posts:read','posts:write','linkedin:publish','schedule:write']::TEXT[],
    "token_endpoint_auth_method" TEXT NOT NULL DEFAULT 'none',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "mcp_oauth_clients_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "mcp_oauth_clients_client_id_key" ON "mcp_oauth_clients"("client_id");

CREATE TABLE "mcp_oauth_codes" (
    "id" TEXT NOT NULL,
    "code_hash" TEXT NOT NULL,
    "code_type" TEXT NOT NULL DEFAULT 'authorization_code',
    "client_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "redirect_uri" TEXT NOT NULL,
    "scopes" TEXT[] NOT NULL,
    "code_challenge" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "mcp_oauth_codes_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "mcp_oauth_codes_code_hash_key" ON "mcp_oauth_codes"("code_hash");
CREATE INDEX "mcp_oauth_codes_client_id_idx" ON "mcp_oauth_codes"("client_id");
CREATE INDEX "mcp_oauth_codes_expires_at_idx" ON "mcp_oauth_codes"("expires_at");
ALTER TABLE "mcp_oauth_codes" ADD CONSTRAINT "mcp_oauth_codes_user_id_fkey"
FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "mcp_oauth_grants" (
    "id" TEXT NOT NULL,
    "client_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "scopes" TEXT[] NOT NULL,
    "access_token_hash" TEXT NOT NULL,
    "refresh_token_hash" TEXT NOT NULL,
    "previous_refresh_token_hash" TEXT,
    "access_expires_at" TIMESTAMP(3) NOT NULL,
    "refresh_expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "mcp_oauth_grants_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "mcp_oauth_grants_refresh_token_hash_key" ON "mcp_oauth_grants"("refresh_token_hash");
CREATE UNIQUE INDEX "mcp_oauth_grants_previous_refresh_token_hash_key" ON "mcp_oauth_grants"("previous_refresh_token_hash");
CREATE INDEX "mcp_oauth_grants_client_id_idx" ON "mcp_oauth_grants"("client_id");
CREATE INDEX "mcp_oauth_grants_user_id_idx" ON "mcp_oauth_grants"("user_id");
CREATE INDEX "mcp_oauth_grants_revoked_at_idx" ON "mcp_oauth_grants"("revoked_at");
ALTER TABLE "mcp_oauth_grants" ADD CONSTRAINT "mcp_oauth_grants_user_id_fkey"
FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "mcp_rate_limits" (
    "key" TEXT NOT NULL,
    "window_start" TIMESTAMPTZ(3) NOT NULL,
    "count" INTEGER NOT NULL,
    CONSTRAINT "mcp_rate_limits_pkey" PRIMARY KEY ("key", "window_start")
);
CREATE INDEX "mcp_rate_limits_window_start_idx" ON "mcp_rate_limits"("window_start");
