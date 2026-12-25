# HookedIn

Generate LinkedIn posts that stop the scroll. AI-powered content creation with proven formatting for maximum engagement.

## Features

### 🤖 AI-Powered Generation
- Smart post generation using Google Gemini AI
- 6 personality types (Thought Leader, Storyteller, Educator, etc.)
- Custom system prompts for personalized voice
- Multiple post types (educational, story, opinion, hook-based)
- Customizable tone and length
- Profile-based context (bio, expertise, target audience)

### 📅 Smart Scheduling System ⭐ NEW
- Tier-based scheduling limits (10-50 posts/month for Free-Starter, unlimited for Pro+)
- Calendar view with drag-and-drop
- Optimal posting time suggestions
- Monthly quota tracking
- Bulk scheduling (Pro+)

### 💰 Flexible Pricing ⭐ NEW
- **Free**: $0 - 10 AI credits, 10 scheduled posts/month
- **BYOK**: $5/mo - Unlimited AI with your Gemini key, 50 scheduled posts
- **Starter**: $9/mo - 150 credits/month, 50 scheduled posts
- **Pro**: $19/mo - 300 credits/month, unlimited scheduling
- **Business**: $39/mo - 750 credits/month, unlimited scheduling
- Multi-period billing (monthly, quarterly, biannual, annual)
- Flat per-month pricing (no confusing discounts)

### 🎨 LinkedIn Optimization
- Advanced formatting (hooks, line breaks, hashtags, emojis)
- **Format tool always FREE** - unlimited access for all users
- Media integration (images/documents)
- Preview mode
- One-click publishing to LinkedIn
- Organization page support

### 📊 Content Management
- Draft system with versioning
- Content ideas library
- Media library (100-unlimited files per tier)
- Post history and analytics
- Multi-account support (Business tier)

## Tech Stack

- Next.js 16 (App Router)
- React 19
- TypeScript
- Tailwind CSS
- Prisma (PostgreSQL)
- Google Gemini AI

## Quick start

Requires Node.js 20.9+ and PostgreSQL.

```bash
npm install
cp .env.example .env      # set DATABASE_URL, JWT_SECRET, ENCRYPTION_KEY, NEXT_PUBLIC_APP_URL
npx prisma db push        # create the tables from prisma/schema.prisma
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Documentation

- [Self-hosting guide](docs/self-hosting.md): full setup, LinkedIn app, QStash, storage, deployment, troubleshooting
- [Configuration reference](docs/configuration.md): every environment variable and what breaks without it
- [Architecture](docs/architecture.md): code map and core flows, written for contributors and coding agents
- [Docs index](docs/README.md)

## Getting a Gemini API Key

1. Visit [Google AI Studio](https://aistudio.google.com/app/apikey)
2. Create a new API key
3. Set it as `GEMINI_API_KEY` for the whole instance, or let users add their own during onboarding or in Settings

## Admin Dashboard

To make a user an admin, update the database, then have the user log in again:

```sql
UPDATE users SET role = 'admin' WHERE email = 'user@example.com';
```

Admin features:
- **User Management**: View, activate/deactivate, delete users
- **Trials & Coupons**: Grant free trials (1 week/1 month), create coupon codes
- **Dynamic Pricing**: Adjust pricing and credits for all tiers (plan features stay fixed)
- **Credit Management**: Manually adjust user credits for support issues
- **Payment Proofs**: Review and approve manual payment submissions
- **Analytics**: Platform metrics, user activity, revenue tracking
- **Activity Logs**: Track all admin actions with timestamps
- **Blog Management**: Create and edit blog posts
- **CSV Export**: Export users, posts, and analytics data
- Access at `/admin` (admin role required)

## Development

```bash
npm run dev          # Start dev server
npm run build        # Build for production
npm run start        # Start production server
npm run lint         # Run ESLint
```

## MCP Integration

HookedIn supports Model Context Protocol (MCP) for AI agent integration.

### Quick Start

1. **Generate API Key**: Go to Settings → MCP Keys tab and create a new API key
2. **Configure MCP Client**: Add to your `mcp.json`:

```json
{
  "mcpServers": {
    "hookedin": {
      "url": "http://localhost:3000/api/mcp",
      "headers": {
        "X-API-Key": "hkin_your_api_key_here"
      }
    }
  }
}
```

3. **Available Tools (20 standard tools; admins also get 8 blog tools)**:
   
   **Core Tools (5):**
   - `generate_linkedin_post` - Generate AI posts with personalization
   - `format_linkedin_post` - Format text with LinkedIn styling
   - `list_user_drafts` - View saved drafts
   - `create_draft_post` - Save posts to account
   - `publish_to_linkedin` - Publish directly to LinkedIn
   
   **Knowledge Graph (3):**
   - `get_user_context` - Get knowledge graph + patterns + schedule
   - `add_content_idea` - Add ideas with optional scheduling
   - `search_user_knowledge` - Search past posts and ideas
   
   **Analytics (3):**
   - `get_post_analytics` - Detailed metrics for posts
   - `get_best_posts` - Top performing content analysis
   - `get_content_insights` - Overall analytics and recommendations
   
   **Scheduling (4):**
   - `get_content_calendar` - View scheduled posts and ideas
   - `create_content_plan` - Generate strategic content plans
   - `schedule_post` - Schedule with optimal timing
   - `update_scheduled_post` - Edit or reschedule posts
   
   **Smart Generation (3):**
   - `generate_from_idea` - Convert bullet points to full posts
   - `generate_post_variations` - Create variations for A/B testing
   - `refine_post` - Improve drafts with AI insights
   
   **Management (2):**
   - `update_draft` - Edit existing drafts
   - `list_linkedin_accounts` - View connected accounts

### Authentication

OAuth 2.1 with PKCE is recommended for remote MCP clients that support browser authorization. Add `https://<your-app>/api/mcp` as the server; clients discover OAuth metadata, sign in, and request consented scopes. Set `NEXT_PUBLIC_APP_URL` to the canonical HTTPS origin in production.

`X-API-Key: hkin_xxx` remains supported for scripts and existing integrations. Keys are user-specific and can be managed or revoked in Settings; connected OAuth apps can be disconnected from the MCP server page. Unscoped app-login JWTs are not accepted as MCP credentials.

OAuth clients must request `admin:blog` to use blog tools, and the signed-in account must have the admin role. Other tools are filtered and authorized by their granted scope.

## License

Copyright © 2026 HookedIn

HookedIn is free software licensed under the [GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0-only).

You can use, study, modify and self-host it. If you run a modified version as a network service, you must make your modified source code available to its users under the same license.
