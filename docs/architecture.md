# Architecture

A map of the codebase for contributors and coding agents. Read this before changing behavior that touches credits, billing, publishing or auth. Product rules (plans, credit costs, what must stay free) are in [AGENTS.md](../AGENTS.md).

## Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Styling | Tailwind CSS 4, shared primitives in `components/ui/` |
| Database | PostgreSQL through Prisma 7 with the `@prisma/adapter-pg` driver adapter |
| AI | Google Gemini (`@google/generative-ai`, model `gemini-2.5-flash`) |
| Scheduling | Upstash QStash delayed messages and cron schedules |
| Storage | S3-compatible bucket (`@aws-sdk/client-s3`) |
| Email | Resend |
| Auth | Custom JWT (cookie `auth-token`), bcryptjs passwords, LinkedIn and GitHub OAuth |

## Directory map

```
app/
  (pages)             about, blog, login, signup, onboarding, dashboard, generate, format,
                      ideas, schedule, media, templates, analytics, mcp, settings,
                      upgrade, payment, subscription, redeem, admin, legal pages
  api/
    auth/             login, signup, logout, email verification, password reset,
                      linkedin/ and github/ OAuth start + callback
    generate/         AI generation (credit reservation and refund)
    posts/            drafts
    linkedin/         publish now (linkedin/post), token refresh, account removal
    schedule/         create, update, cancel scheduled posts (QStash)
    webhooks/qstash/  QStash delivers scheduled posts here and the post is published
    cron/             monthly resets, called by QStash schedules
    media/, og-assets/  uploads to S3, link-preview images
    payment/          manual payment proof upload
    admin/            admin-only APIs (users, credits, trials, coupons, pricing, payments, blogs)
    mcp/              Model Context Protocol endpoint for AI agents
    user/             profile, settings, API keys, LinkedIn accounts
components/
  ui/primitives.tsx   buttons, inputs, Panel, Modal, Tabs, Badge, Pagination, table classes
  ui/feedback.tsx     toast and confirm dialogs (FeedbackProvider in app/layout.tsx)
  admin/              admin-only components
config/pricing.ts     default plans, credits, limits and features
lib/                  server logic (see below)
prisma/schema.prisma  database schema (source of truth)
proxy.ts              request guard: auth and admin checks for pages and API routes
```

## Key modules in `lib/`

| File | Responsibility |
|---|---|
| `auth.ts` | JWT sign/verify, password hashing |
| `auth-context.tsx` | Client-side auth state |
| `admin-auth.ts` | `verifyAdmin`: requires `role = 'admin'` and an active account |
| `encryption.ts` | AES-256-GCM encrypt/decrypt for stored secrets |
| `credits.ts` | Credit costs and checks |
| `subscription.ts` | Plan state, `isPaidUser` (cancelled plans keep access until the end date) |
| `billing.ts` | Billing periods (monthly, quarterly, biannually, annually) and price math |
| `dynamic-pricing.ts` | Merges admin overrides from `pricing_config` into `config/pricing.ts` defaults |
| `ai-generator.ts` | Prompt building with user personalization, Gemini calls |
| `formatting-engine.ts`, `unicode-formatter.ts` | LinkedIn formatting (free feature) |
| `linkedin-credentials.ts` | Picks the LinkedIn account to post with: requested account, then primary, then the legacy token on `users` |
| `linkedin-media.ts` | Uploads images, documents and video to LinkedIn |
| `s3.ts` | Bucket client and public URL building |
| `email.ts`, `verification.ts` | Email sending, verification and reset tokens |
| `rate-limit.ts` | In-memory rate limiting (per instance) |
| `mcp*.ts` | MCP tools, API keys and per-user isolation |

## Core flows

### Generation and credits
1. `POST /api/generate` checks the user's plan and key.
2. BYOK users use their own Gemini key and spend 0 credits.
3. Other users spend credits. Credits are reserved first with a conditional `updateMany` (`credits_remaining >= cost`), so two requests cannot overspend.
4. If Gemini fails, the reserved credits are refunded.

Free users can generate with the platform key until their 10 trial credits run out.

### Publishing and scheduling
1. Publish now: `app/api/linkedin/post/route.ts` resolves credentials with `resolveLinkedInCredentials` and posts to LinkedIn.
2. Schedule: `app/api/schedule/create` stores a `scheduled_posts` row and publishes a QStash message with `notBefore` set to the scheduled time, targeting `${NEXT_PUBLIC_APP_URL}/api/webhooks/qstash`.
3. At that time QStash calls the webhook. The webhook verifies the signature, skips the row unless its status is still `pending` (delayed messages are not recalled when a post is cancelled), then publishes.

### Monthly resets
QStash schedules call `/api/cron/reset-credits` (`0 0 1 * *`) and `/api/cron/reset-scheduling-count` (`5 0 1 * *`). Both are wrapped in `verifySignatureAppRouter` and reject unsigned requests.

The credit reset applies to active paid plans. It grants the plan's monthly credits plus unused credits up to the plan's rollover cap, and marks plans past their end date as expired.

### Payments (manual)
1. A user uploads a payment proof with the chosen plan and billing period.
2. An admin approves it in **Admin → Payments**, optionally overriding the plan.
3. Approval sets the tier, the end date for the period, and the monthly credits.

Users cannot change their own tier through the API.

### Admin access
Admins are users with `role = 'admin'`. There is no UI to create the first one; see [self-hosting.md](./self-hosting.md#9-create-the-first-admin). Admin actions are written to `activity_logs`.

## Database

- `prisma/schema.prisma` is the source of truth. Apply it with `npx prisma db push`.
- The files in `prisma/migrations/` are a partial history of changes made to the hosted database. They cannot build a database from empty.
- Main tables: `users` (plan, credits, personalization), `posts`, `scheduled_posts`, `linkedin_accounts`, `linkedin_organizations`, `api_keys` (encrypted Gemini keys), `mcp_api_keys`, `payment_proofs`, `pricing_config`, `coupons`, `coupon_usages`, `media_library`, `og_assets`, `activity_logs`, `blogs`.

## Conventions

- Format must stay free and must not require sign-in to any service.
- Check credits before any AI action and show the cost before charging.
- Use the primitives in `components/ui/primitives.tsx` and the `useFeedback` hook rather than new one-off styles or `alert()`.
- Palette: slate neutrals with brand blue `#0a66c2` (hover `#004182`). No gradients.
- Validate input at the API boundary. Never return secrets or tokens to the client.
- Checks before committing: `npx tsc --noEmit` and `npm run build`.
