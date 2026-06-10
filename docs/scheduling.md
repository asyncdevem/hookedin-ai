# HookedIn Scheduling System

## Overview

HookedIn uses a **database-driven scheduling system** that works on any hosting platform (Vercel, Railway, AWS, etc.) without requiring external cron services or platform-specific features.

## How It Works

### 1. Opportunistic Scheduling (Automatic)

The scheduler runs automatically using a **middleware-based approach**:

- Every API request triggers a scheduler check via middleware
- The system checks if 1 minute has passed since the last run
- If yes, it processes pending scheduled posts in the background
- The check is lightweight and doesn't slow down API responses

**Files:**
- `middleware.ts` - Adds scheduler check header to API requests
- `lib/scheduler-manager.ts` - Manages scheduler timing using database
- `lib/scheduler.ts` - Core scheduling logic

### 2. Manual/External Trigger (Optional)

You can also trigger the scheduler manually or via external cron services:

**Endpoint:** `POST /api/schedule/process`

**Headers:**
```
Authorization: Bearer YOUR_CRON_SECRET
```

**Example with cURL:**
```bash
curl -X POST https://hookedinai.zeppelinlabs.digital/api/schedule/process \
  -H "Authorization: Bearer your-cron-secret"
```

## Setup

### 1. Environment Variables

Add to your `.env` or `.env.local`:

```env
# Scheduler Security
CRON_SECRET=your-random-secret-key-here

# LinkedIn OAuth (required for posting)
LINKEDIN_CLIENT_ID=your-linkedin-client-id
LINKEDIN_CLIENT_SECRET=your-linkedin-client-secret
```

### 2. Database

The scheduler uses the existing `activity_logs` table to track the last run time. No additional tables needed!

### 3. External Cron (Optional)

If you want guaranteed execution every minute, set up an external cron service:

#### Option A: Cron-job.org (Free)
1. Go to https://cron-job.org
2. Create a free account
3. Add a new cron job:
   - URL: `https://hookedinai.zeppelinlabs.digital/api/schedule/process`
   - Schedule: `* * * * *` (every minute)
   - Request method: POST
   - Headers: `Authorization: Bearer YOUR_CRON_SECRET`

#### Option B: UptimeRobot (Free)
1. Go to https://uptimerobot.com
2. Create a monitor:
   - Type: HTTP(s)
   - URL: `https://hookedinai.zeppelinlabs.digital/api/schedule/process`
   - Interval: 1 minute
   - Custom HTTP Headers: `Authorization: Bearer YOUR_CRON_SECRET`

#### Option C: EasyCron (Free tier available)
1. Go to https://www.easycron.com
2. Create a cron job with 1-minute interval

#### Option D: GitHub Actions (Free for public repos)
Create `.github/workflows/scheduler.yml`:

```yaml
name: Trigger Scheduler

on:
  schedule:
    - cron: '* * * * *'  # Every minute
  workflow_dispatch:  # Allow manual trigger

jobs:
  trigger:
    runs-on: ubuntu-latest
    steps:
      - name: Trigger Scheduler
        run: |
          curl -X POST ${{ secrets.APP_URL }}/api/schedule/process \
            -H "Authorization: Bearer ${{ secrets.CRON_SECRET }}"
```

## How Scheduled Posts Work

### 1. User Schedules a Post

```typescript
POST /api/schedule/create
{
  "postContent": "Your LinkedIn post content",
  "scheduledFor": "2026-05-11T14:30:00Z"
}
```

This creates a `ScheduledPost` record with status `pending`.

### 2. Scheduler Processes Posts

Every minute, the scheduler:

1. Finds all `pending` posts where `scheduledFor <= now`
2. For each post:
   - Checks if user has LinkedIn connected
   - Refreshes LinkedIn token if expired
   - Posts to LinkedIn API
   - Updates status to `posted` or `failed`

### 3. User Sees Results

- **Pending**: Post is waiting to be published
- **Posted**: Successfully published to LinkedIn
- **Failed**: Error occurred (with error message)

## Monitoring

### Check Scheduler Status

```bash
# Check last run time
curl https://hookedinai.zeppelinlabs.digital/api/schedule/process \
  -H "Authorization: Bearer YOUR_CRON_SECRET"
```

### View Logs

The scheduler logs all activity:
- `[Scheduler Manager]` - Timing and coordination
- `[Scheduler]` - Post processing
- `[Cron]` - External triggers

Check your hosting platform's logs:
- **Vercel**: Dashboard → Logs
- **Railway**: Project → Logs
- **AWS**: CloudWatch Logs

## Troubleshooting

### Posts Not Being Published

1. **Check LinkedIn Connection**
   - User must have LinkedIn account connected
   - Token must not be expired

2. **Check Scheduler is Running**
   - Look for `[Scheduler Manager]` logs
   - Manually trigger: `POST /api/schedule/process`

3. **Check Post Status**
   - View scheduled posts in calendar
   - Check `errorMessage` field for failed posts

### Scheduler Not Running

1. **Verify Middleware**
   - Make sure `middleware.ts` exists
   - Check that API routes are being called

2. **Check Database**
   - Verify `activity_logs` table exists
   - Check for `SCHEDULER_RUN` entries

3. **Manual Trigger**
   ```bash
   curl -X POST https://hookedinai.zeppelinlabs.digital/api/schedule/process \
     -H "Authorization: Bearer YOUR_CRON_SECRET"
   ```

### LinkedIn Token Expired

The scheduler automatically refreshes tokens if:
- User has `linkedinRefreshToken` stored
- Refresh token is still valid

If refresh fails, post status is set to `failed` with error message.

## Architecture Benefits

### ✅ Platform Agnostic
- Works on Vercel, Railway, AWS, Netlify, etc.
- No platform-specific features required

### ✅ No External Dependencies
- Doesn't require external cron services (but supports them)
- Uses database for coordination

### ✅ Serverless Friendly
- Works with serverless functions
- No long-running processes needed

### ✅ Scalable
- Multiple instances coordinate via database
- Prevents duplicate processing

### ✅ Reliable
- Automatic token refresh
- Detailed error logging
- Retry-friendly (failed posts stay in queue)

## Security

### CRON_SECRET

The `CRON_SECRET` prevents unauthorized access to the scheduler endpoint:

```env
# Generate a strong secret
CRON_SECRET=$(openssl rand -base64 32)
```

### Rate Limiting

The scheduler processes posts sequentially to avoid:
- LinkedIn API rate limits
- Database connection exhaustion
- Memory issues

## Performance

### Lightweight Checks

The middleware check is very fast:
- Single database query
- Timestamp comparison
- No blocking operations

### Background Processing

Post processing happens in the background:
- API requests return immediately
- Processing doesn't block user requests
- Errors are logged and stored

## Future Enhancements

### Prisma Pulse Integration

When using Prisma Pulse, you can trigger scheduling based on database events:

```typescript
// Future implementation
const subscription = await prisma.scheduledPost.subscribe({
  create: true,
  update: true,
});

for await (const event of subscription) {
  if (event.action === 'create') {
    // Schedule processing for this post
  }
}
```

### Batch Processing

For high-volume scenarios:
- Process multiple posts in parallel
- Implement queue system (Bull, BullMQ)
- Use worker threads

### Advanced Scheduling

- Optimal posting times (AI-powered)
- Timezone-aware scheduling
- Recurring posts
- Post templates

## Support

For issues or questions:
1. Check logs for error messages
2. Verify environment variables
3. Test with manual trigger
4. Check LinkedIn API status

---

**Last Updated**: May 11, 2026
**Version**: 1.0
