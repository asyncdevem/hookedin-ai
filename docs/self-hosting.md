# Self-hosting HookedIn

This guide takes you from an empty machine to a running HookedIn instance. Follow the steps in order. Each step ends with a check you can run before moving on.

For every environment variable in detail, see [configuration.md](./configuration.md). For a map of the code, see [architecture.md](./architecture.md).

## Contents

1. [What you need](#1-what-you-need)
2. [Get the code](#2-get-the-code)
3. [Create the database](#3-create-the-database)
4. [Generate secrets](#4-generate-secrets)
5. [Create the LinkedIn app](#5-create-the-linkedin-app)
6. [Optional services](#6-optional-services)
7. [Create the schema](#7-create-the-schema)
8. [Run locally](#8-run-locally)
9. [Create the first admin](#9-create-the-first-admin)
10. [Deploy to production](#10-deploy-to-production)
11. [Set up the monthly cron jobs](#11-set-up-the-monthly-cron-jobs)
12. [Verify the install](#12-verify-the-install)
13. [Upgrading](#13-upgrading)
14. [Troubleshooting](#14-troubleshooting)
15. [License obligations (AGPL-3.0)](#15-license-obligations-agpl-30)

## 1. What you need

| Requirement | Version or notes | Needed for |
|---|---|---|
| Node.js | 20.9 or newer (developed on Node 24) | Next.js 16 |
| npm | ships with Node | installing dependencies |
| PostgreSQL | 14 or newer, local or hosted (Neon, Supabase, RDS, Railway) | all data |
| LinkedIn developer app | free | sign-in with LinkedIn and publishing |
| Google Gemini API key | free tier available | AI generation (optional if every user brings their own key) |
| Upstash QStash account | free tier available | scheduled posts and monthly credit resets |
| S3-compatible bucket | any provider | media library and link-preview images |
| Resend account | free tier available | verification and password-reset emails |

Only Node, PostgreSQL and the three core secrets are strictly required to boot the app. The table in [configuration.md](./configuration.md#feature-matrix) shows which features stop working when a service is missing.

## 2. Get the code

```bash
git clone https://github.com/madnansultandotme/hookedin.git
cd hookedin
npm install
cp .env.example .env
```

`npm install` also runs `prisma generate` through the `postinstall` script.

Check: `node_modules/.prisma/client` exists and `npm install` ended without errors.

## 3. Create the database

Create an empty PostgreSQL database and put its connection string in `.env`:

```env
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/hookedin
```

Hosted providers usually need `?sslmode=require` at the end of the URL.

Check: `npx prisma db pull --print` connects without an authentication or network error. On an empty database it reports that no tables were found, which is expected.

## 4. Generate secrets

Run each command once and paste the output into `.env`.

```bash
# JWT_SECRET: signs login tokens (7-day expiry)
node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"

# ENCRYPTION_KEY: AES-256-GCM key for stored API keys and LinkedIn tokens (32 bytes, base64)
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

```env
JWT_SECRET=<first output>
ENCRYPTION_KEY=<second output>
```

Never change `ENCRYPTION_KEY` after users have saved API keys or connected LinkedIn. Data encrypted with the old key cannot be decrypted, and users would have to reconnect.

Check: both values are set and `ENCRYPTION_KEY` decodes to 32 bytes:

```bash
node -e "require('dotenv').config(); console.log(Buffer.from(process.env.ENCRYPTION_KEY,'base64').length)"
```

The output must be `32`.

## 5. Create the LinkedIn app

LinkedIn is used for sign-in and for publishing posts. Without it, users can still sign up with email and use the Format tool, but they cannot publish.

1. Go to <https://www.linkedin.com/developers/apps> and create an app. LinkedIn requires a company page to attach it to.
2. On the **Products** tab, add:
   - **Sign In with LinkedIn using OpenID Connect** (gives `openid profile email`)
   - **Share on LinkedIn** (gives `w_member_social`)
3. On the **Auth** tab, copy the Client ID and Client Secret.
4. Under **Authorized redirect URLs**, add one URL per environment:
   - `http://localhost:3000/api/auth/linkedin/callback`
   - `https://YOUR_DOMAIN/api/auth/linkedin/callback`

```env
LINKEDIN_CLIENT_ID=...
LINKEDIN_CLIENT_SECRET=...
LINKEDIN_REDIRECT_URI=http://localhost:3000/api/auth/linkedin/callback
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

`LINKEDIN_REDIRECT_URI` must match a registered URL exactly, including the scheme and any trailing slash.

The app requests `openid profile email w_member_social`. Posting to organization pages needs the **Community Management API** product, which LinkedIn approves separately. The scopes for it are commented out in `app/api/auth/linkedin/route.ts`.

## 6. Optional services

Skip any of these for a first boot and come back later. Each one enables specific features.

### Google Gemini (AI generation)

1. Create a key at <https://aistudio.google.com/app/apikey>.
2. Set `GEMINI_API_KEY=...`.

This is the platform key used for users who have not added their own key. Generation uses the `gemini-2.5-flash` model. If you leave it empty, only users who add their own key in **Settings → API Key** (the BYOK plan) can generate.

### Upstash QStash (scheduling and monthly resets)

1. Create an account at <https://console.upstash.com/qstash>.
2. Copy the token and both signing keys from the QStash dashboard.

```env
QSTASH_TOKEN=...
QSTASH_CURRENT_SIGNING_KEY=...
QSTASH_NEXT_SIGNING_KEY=...
```

QStash calls your app over the public internet, at `${NEXT_PUBLIC_APP_URL}/api/webhooks/qstash`. It cannot reach `localhost`. For local testing, see [Scheduling on localhost](#scheduling-on-localhost).

### S3-compatible storage (media library and link previews)

Any S3-compatible provider works (AWS S3, Cloudflare R2, Backblaze B2, MinIO, Prisma Object Store). The client uses path-style URLs.

```env
S3_ENDPOINT=https://YOUR_S3_ENDPOINT
S3_ACCESS_KEY_ID=...
S3_SECRET_ACCESS_KEY=...
S3_BUCKET=hookedin-media
S3_REGION=auto
```

The app builds public file URLs as `${S3_ENDPOINT}/${S3_BUCKET}/${key}`. That URL must be publicly readable, because LinkedIn and browsers load images from it directly. Enable public read on the bucket, or put a public endpoint in `S3_ENDPOINT`.

Profile avatars are stored in the database, so they work without S3.

### Resend (email)

1. Create an account at <https://resend.com> and verify a sending domain.
2. Set:

```env
RESEND_API_KEY=re_...
FROM_EMAIL=noreply@YOUR_DOMAIN
```

Without `RESEND_API_KEY`, emails are not sent. The app logs the recipient and subject to the server console and carries on. Email sign-ups then cannot verify themselves; see [Users cannot log in after email sign-up](#users-cannot-log-in-after-email-sign-up).

### GitHub sign-in

1. Create an OAuth app at <https://github.com/settings/developers>.
2. Set the callback URL to `https://YOUR_DOMAIN/api/auth/github/callback` (or the localhost version).

```env
GITHUB_CLIENT_ID=...
GITHUB_CLIENT_SECRET=...
GITHUB_REDIRECT_URI=http://localhost:3000/api/auth/github/callback
```

## 7. Create the schema

On a new, empty database, create the tables from `prisma/schema.prisma`:

```bash
npx prisma db push
npx prisma generate
```

Do not use `npx prisma migrate deploy` on an empty database. The files in `prisma/migrations/` are incremental changes made against an existing database. They do not create every table, and the first one alters a table that does not exist yet, so the command fails on a fresh install.

Check: `npx prisma db pull --print` now lists 18 models, including `users`, `posts`, `scheduled_posts` and `pricing_config`.

Pricing works without seed data. When `pricing_config` is empty, the app uses the defaults in `config/pricing.ts`. Admins can override prices later in **Admin → Pricing**.

## 8. Run locally

```bash
npm run dev
```

Open <http://localhost:3000>, sign up, and finish onboarding.

Check:
- The landing page loads with no errors in the terminal.
- **Format** works without signing in to any service (it never uses credits or AI).
- **Generate** produces a draft if `GEMINI_API_KEY` is set.

## 9. Create the first admin

There is no admin sign-up screen. Promote an existing account in the database:

```sql
UPDATE users SET role = 'admin' WHERE email = 'you@example.com';
```

Run it with `psql "$DATABASE_URL"`, your provider's SQL console, or `npx prisma studio`.

Log out and log in again so a fresh token is issued, then open `/admin`. Admin routes check both `role = 'admin'` and `is_active = true`.

## 10. Deploy to production

### Build checklist

1. Set every variable from your `.env` in the host's environment settings.
2. Change the URLs to your domain:
   - `NEXT_PUBLIC_APP_URL=https://YOUR_DOMAIN` (no trailing slash)
   - `LINKEDIN_REDIRECT_URI=https://YOUR_DOMAIN/api/auth/linkedin/callback`
   - `GITHUB_REDIRECT_URI=https://YOUR_DOMAIN/api/auth/github/callback`
3. Add the production redirect URLs to the LinkedIn and GitHub apps.
4. Set `NODE_ENV=production` (most hosts do this for you).

`NEXT_PUBLIC_APP_URL` is read at build time by client code. Rebuild after you change it.

### Option A: Vercel

1. Import the repository in Vercel. The framework is detected as Next.js and no `vercel.json` is needed.
2. Add the environment variables under **Settings → Environment Variables**.
3. Deploy. `npm install` runs `prisma generate` automatically.

If you use a serverless host, use a pooled database connection string (for example Neon's `-pooler` host or Supabase's pooler on port 6543). Each function instance opens its own `pg` pool.

### Option B: Any Node server (VPS, Railway, Render, Fly.io)

```bash
npm ci
npm run build
npm start        # listens on port 3000; set PORT to change it
```

Run it under a process manager (systemd, pm2) and put a reverse proxy with HTTPS (Caddy, nginx) in front. LinkedIn requires HTTPS redirect URLs in production.

The repository does not ship a Dockerfile. If you write one, use a Node 20+ image, run `npm ci` and `npm run build`, and pass the environment variables at runtime.

## 11. Set up the monthly cron jobs

Two endpoints reset monthly allowances. They only accept requests signed by QStash, so create them as QStash schedules: in the console under **Schedules → Create**, or with the API.

| Endpoint | Method | Cron (UTC) | What it does |
|---|---|---|---|
| `https://YOUR_DOMAIN/api/cron/reset-credits` | POST | `0 0 1 * *` | Refills credits for active paid plans, applying rollover limits |
| `https://YOUR_DOMAIN/api/cron/reset-scheduling-count` | POST | `5 0 1 * *` | Resets each user's monthly scheduled-post counter |

Example with the QStash REST API:

```bash
curl -X POST "https://qstash.upstash.io/v2/schedules/https://YOUR_DOMAIN/api/cron/reset-credits" \
  -H "Authorization: Bearer $QSTASH_TOKEN" \
  -H "Upstash-Cron: 0 0 1 * *"

curl -X POST "https://qstash.upstash.io/v2/schedules/https://YOUR_DOMAIN/api/cron/reset-scheduling-count" \
  -H "Authorization: Bearer $QSTASH_TOKEN" \
  -H "Upstash-Cron: 5 0 1 * *"
```

If your QStash account is in a region other than the default, use the URL shown in your QStash dashboard instead of `qstash.upstash.io`.

Without these schedules, paid users never receive their next month of credits.

Scheduled posts do not need a schedule. Each one is a single delayed QStash message created when the user schedules the post.

## 12. Verify the install

Work through this list on the deployed site:

- [ ] `/` loads, and `/login` shows the LinkedIn button.
- [ ] Email sign-up sends a verification email (or you verified the user by hand).
- [ ] LinkedIn sign-in returns to `/dashboard` with no `?error=` in the URL.
- [ ] **Format** turns plain text into a formatted post.
- [ ] **Generate** creates a draft, and the credit balance in the sidebar drops by the cost shown.
- [ ] **Publish now** on a draft creates a post on LinkedIn.
- [ ] Scheduling a post 5 minutes ahead publishes it. The QStash console shows a delivered message to `/api/webhooks/qstash`.
- [ ] **Media** uploads a file, and its URL opens in a private browser window.
- [ ] `/admin` opens for the admin account and returns an error for a normal account.
- [ ] Both cron schedules appear in the QStash console.

## 13. Upgrading

```bash
git pull
npm ci
npx prisma db push      # apply schema changes from prisma/schema.prisma
npm run build
```

Back up the database before `db push`. If a change would drop a column or table with data in it, Prisma stops and asks for confirmation. Read the warning before you accept it.

## 14. Troubleshooting

### `FATAL: JWT_SECRET environment variable is not set`
`JWT_SECRET` is missing in the runtime environment. On Vercel, check that the variable is enabled for the environment you deployed (Production or Preview).

### LinkedIn: `redirect_uri does not match`
`LINKEDIN_REDIRECT_URI` differs from the URLs registered in the LinkedIn app. Compare them character by character, including `http` vs `https` and trailing slashes.

### LinkedIn sign-in works but publishing fails with 403
The app is missing the **Share on LinkedIn** product, or the user signed in before it was added. Add the product, then have the user reconnect in **Settings → Accounts**.

### Users cannot log in after email sign-up
Email accounts must be verified before login. Without Resend, no email is sent. Verify the user by hand:

```sql
UPDATE users SET email_verified = true WHERE email = 'user@example.com';
```

Users who sign in with LinkedIn or GitHub are verified automatically.

### Saved API keys or LinkedIn connections stopped working after a redeploy
`ENCRYPTION_KEY` changed. Restore the old value. If it is lost, users must re-enter their Gemini key and reconnect LinkedIn.

### Scheduled posts stay "pending"
- `NEXT_PUBLIC_APP_URL` points to `localhost` or a URL QStash cannot reach.
- The signing keys in the app do not match the QStash dashboard, so the webhook rejects the request. The QStash console shows the delivery failure and the response code.
- The app was rebuilt with a different `NEXT_PUBLIC_APP_URL` after the post was scheduled. Messages keep the URL they were created with.

### Scheduling on localhost
QStash cannot call `localhost`. Choose one:
- Expose your dev server with a tunnel (ngrok, Cloudflare Tunnel) and set `NEXT_PUBLIC_APP_URL` to the tunnel URL.
- Run the local QStash dev server (`npx @upstash/qstash-cli dev`), which delivers to local URLs. Use the token and signing keys it prints, and set `QSTASH_URL=http://127.0.0.1:8080`. See <https://upstash.com/docs/qstash/howto/local-development>.

### "Generation failed" for every user
`GEMINI_API_KEY` is missing or invalid, and the user has no key of their own. Credits reserved for a failed generation are refunded.

### Media uploads fail, or images do not show on LinkedIn
- One of the `S3_*` variables is missing.
- The bucket is not publicly readable at `${S3_ENDPOINT}/${S3_BUCKET}/...`.

### Database connection errors on serverless hosts (`too many clients`)
Use your provider's pooled connection string.

## 15. License obligations (AGPL-3.0)

HookedIn is licensed under the GNU Affero General Public License v3.0 (`AGPL-3.0-only`). See [LICENSE](../LICENSE).

In plain terms (this is not legal advice):

- You may run, modify and host HookedIn, including for commercial use.
- If you modify it and let other people use it over a network, you must offer those users the complete source code of your modified version, under the same license.
- The footer has a **Source code** link. If you run a modified version, point that link at your own public repository (`components/Footer.tsx`).
- Keep the copyright and license notices.

Running HookedIn unmodified for yourself or your team needs nothing beyond keeping the license file.
