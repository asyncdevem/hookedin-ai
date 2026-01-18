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
