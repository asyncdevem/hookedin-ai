# HookedIn

Generate LinkedIn posts that stop the scroll. AI-powered content creation with proven formatting for maximum engagement.

## Features

- AI-powered post generation using your own Gemini API key
- LinkedIn-optimized formatting (hooks, line breaks, hashtags)
- Multiple post types (educational, story, opinion, hook-based)
- Customizable tone and length
- Draft management
- One-click copy to LinkedIn

## Tech Stack

- Next.js 16 (App Router)
- React 19
- TypeScript
- Tailwind CSS
- Prisma (PostgreSQL)
- Google Gemini AI

## Setup

1. Install dependencies:
```bash
npm install
```

2. Set up environment variables:
```bash
cp .env.example .env
```

Edit `.env` and configure:
- `DATABASE_URL`: PostgreSQL connection string
- `JWT_SECRET`: Random secret for JWT tokens
- `ENCRYPTION_KEY`: 32-character key for API key encryption

3. Set up database:
```bash
npx prisma migrate dev --name init
npx prisma generate
```

4. Run development server:
```bash
npm run dev
```

5. Open [http://localhost:3000](http://localhost:3000)

## Getting a Gemini API Key

1. Visit [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Create a new API key
3. Add it during onboarding or in Settings

## Project Structure

```
app/
├── api/              # API routes
├── dashboard/        # Main dashboard
├── generate/         # Post generator
├── login/           # Authentication
├── signup/
├── onboarding/
└── settings/

lib/
├── auth.ts          # Authentication utilities
├── encryption.ts    # API key encryption
├── ai-generator.ts  # Gemini AI integration
├── formatting-engine.ts  # LinkedIn formatting
└── prisma.ts        # Database client

prisma/
└── schema.prisma    # Database schema
```

## Admin Dashboard

To make a user an admin:

```bash
npx tsx scripts/make-admin.ts user@example.com
```

Admin features:
- User management (view, activate/deactivate, delete)
- Platform analytics and metrics
- Activity tracking and logs
- CSV export for users and posts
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

3. **Available Tools (20 Total)**:
   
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

Two methods supported:
- **API Key** (recommended): `X-API-Key: hkin_xxx` header
- **JWT Token**: `Authorization: Bearer token` header

API keys are user-specific and can be managed in Settings.
