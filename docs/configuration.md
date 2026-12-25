# Configuration reference

Every environment variable HookedIn reads, where it is read, and what happens when it is missing. Set them in `.env` for local development and in your host's settings for production. `.env.example` has the same list with placeholder values.

## Required

The app does not work without these.

| Variable | Example | Read in | Notes |
|---|---|---|---|
| `DATABASE_URL` | `postgresql://user:pass@host:5432/hookedin` | `lib/prisma.ts`, `prisma.config.ts` | PostgreSQL connection string. Use a pooled URL on serverless hosts. |
| `JWT_SECRET` | 48 random bytes, base64 | `lib/auth.ts` | Signs login tokens (7-day expiry). The server throws `FATAL: JWT_SECRET environment variable is not set` without it. Changing it logs everyone out. |
| `ENCRYPTION_KEY` | 32 random bytes, base64 | `lib/encryption.ts` | AES-256-GCM key for users' Gemini keys and LinkedIn tokens. A base64 value that decodes to 32 bytes is used as-is; any other string is padded or cut to 32 characters. Never change it after users have saved data. |
| `NEXT_PUBLIC_APP_URL` | `https://hookedin.example.com` | OAuth callbacks, `lib/verification.ts`, scheduling routes | Public base URL with no trailing slash. Used for OAuth redirects, email links and the QStash webhook URL. Inlined into client code at build time, so rebuild after changing it. |

Generate the secrets with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"   # JWT_SECRET
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"   # ENCRYPTION_KEY
```

## LinkedIn (sign-in and publishing)

| Variable | Example | Read in | Notes |
|---|---|---|---|
| `LINKEDIN_CLIENT_ID` | | `app/api/auth/linkedin/**`, `app/api/linkedin/**`, `lib/linkedin-credentials.ts` | From the LinkedIn developer app. |
| `LINKEDIN_CLIENT_SECRET` | | same, used for token exchange and refresh | |
| `LINKEDIN_REDIRECT_URI` | `https://YOUR_DOMAIN/api/auth/linkedin/callback` | both LinkedIn auth routes | Must exactly match a URL registered in the LinkedIn app. |

Required LinkedIn products: **Sign In with LinkedIn using OpenID Connect** and **Share on LinkedIn**. Requested scopes: `openid profile email w_member_social`.

## AI generation

| Variable | Read in | Notes |
|---|---|---|
| `GEMINI_API_KEY` | `app/api/generate/route.ts`, `app/api/og-assets/analyze/route.ts`, `lib/mcp-generation.ts`, `lib/mcp.ts` | Platform key, used when a user has not saved their own key. Model: `gemini-2.5-flash`. Users may also store their own key in Settings; generations still count toward their monthly plan limit (Free 15 / Pro 150 / Business 500). |

## Scheduling (Upstash QStash)

| Variable | Read in | Notes |
|---|---|---|
| `QSTASH_TOKEN` | `app/api/schedule/**`, `lib/mcp-scheduling.ts` | Publishes delayed messages for scheduled posts. |
| `QSTASH_CURRENT_SIGNING_KEY` | `@upstash/qstash/nextjs` (`verifySignatureAppRouter`) | Verifies requests to `/api/webhooks/qstash` and `/api/cron/*` (`reset-credits`, `reset-scheduling-count`, and daily `media-retention`). Read implicitly by the SDK. |
| `QSTASH_NEXT_SIGNING_KEY` | same | Used during signing-key rotation. |
| `QSTASH_URL` | `@upstash/qstash` SDK | Optional. Only needed for a non-default QStash region or the local dev server (`http://127.0.0.1:8080`). |

## File storage (S3-compatible)

| Variable | Example | Read in | Notes |
|---|---|---|---|
| `S3_ENDPOINT` | `https://s3.us-east-1.amazonaws.com` | `lib/s3.ts`, `app/api/media/**`, `app/api/og-assets/**`, `lib/linkedin-media.ts` | Path-style client. Public URLs are built as `${S3_ENDPOINT}/${S3_BUCKET}/${key}` and must be publicly readable. |
| `S3_ACCESS_KEY_ID` | | same | |
| `S3_SECRET_ACCESS_KEY` | | same | |
| `S3_BUCKET` | `hookedin-media` | same | |
| `S3_REGION` | `auto` | same | Defaults to `auto`. |

## Email (Resend)

| Variable | Default | Read in | Notes |
|---|---|---|---|
| `RESEND_API_KEY` | none | `lib/email.ts` | Without it, non-critical emails are skipped and recipient/subject are logged. Mobile verification code delivery (`POST /api/auth/mobile/request-code`) requires it in production and returns an error if missing. |
| `FROM_EMAIL` | `noreply@hookedin.app` | `lib/email.ts` | Must be on a domain verified in Resend. |

## GitHub sign-in (optional)

| Variable | Example | Read in |
|---|---|---|
| `GITHUB_CLIENT_ID` | | `app/api/auth/github/**` |
| `GITHUB_CLIENT_SECRET` | | `app/api/auth/github/callback/route.ts` |
| `GITHUB_REDIRECT_URI` | `https://YOUR_DOMAIN/api/auth/github/callback` | `app/api/auth/github/**` |

## Runtime

| Variable | Notes |
|---|---|
| `NODE_ENV` | Set to `production` by `next build` / `next start` and by most hosts. Controls the `secure` flag on auth cookies, error detail in API responses and Prisma logging. |
| `PORT` | Port for `npm start`. Defaults to 3000. |

## Reserved, not read by the code

`.env.example` lists these for planned features. Setting them has no effect today.

| Variable | Planned use |
|---|---|
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Automated billing. Payments are currently manual proofs reviewed in **Admin → Payments**. |

## Feature matrix

What works when an optional service is not configured.

| Missing | Still works | Stops working |
|---|---|---|
| LinkedIn app | Email sign-up, Format, Generate, drafts | LinkedIn sign-in, publishing, scheduling (needs a LinkedIn account to post to) |
| `GEMINI_API_KEY` | Everything for users with their own saved key (still counts toward monthly limit) | Generation for users without a key |
| QStash | Publishing immediately | Scheduled posts, monthly AI/scheduling counter resets, daily media-retention cleanup (`0 3 * * *` -> `/api/cron/media-retention`) |
| S3 | Text posts, avatars (stored in the database) | Media library, image/document/video posts, link-preview (OG) images |
| Resend | Everything else | Verification, password-reset, plan-limit/retention warning emails, and mobile companion login codes (required in production) |
| GitHub app | Everything else | GitHub sign-in and the GitHub connection in Settings |
