# LinkedIn Post Scheduling Feature

## Overview

The HookedIn application includes a LinkedIn post scheduling feature for Pro users. Posts can be scheduled to be automatically published to LinkedIn at a specified future time.

## Architecture

### Database Schema

The `ScheduledPost` table stores scheduled posts with the following fields:

- `id`: Unique identifier
- `userId`: Reference to the user who created the post
- `postContent`: The content to be posted
- `scheduledFor`: DateTime when the post should be published
- `status`: Current status (`pending`, `posted`, `failed`)
- `linkedinPostId`: LinkedIn's post ID after successful posting
- `errorMessage`: Error details if posting failed
- `createdAt`: When the scheduled post was created
- `updatedAt`: Last update timestamp

### Scheduling System

The application uses **node-cron** to run a background job that checks for posts to publish every minute.

#### Components:

1. **`lib/scheduler.ts`**: Core scheduler logic
   - Initializes node-cron job to run every minute
   - Processes pending posts that are due
   - Handles LinkedIn API calls
   - Manages token refresh
   - Updates post status

2. **`lib/init-scheduler.ts`**: Initialization module
   - Imported in the root layout
   - Starts the scheduler when the app starts
   - Only runs on the server side

3. **`app/api/schedule/process/route.ts`**: Manual trigger endpoint
   - Allows manual triggering of post processing
   - Protected by CRON_SECRET
   - Useful for testing or external triggers

### API Endpoints

#### POST `/api/schedule/create`
Create a new scheduled post (Pro users only)

**Request:**
```json
{
  "postContent": "Your LinkedIn post content",
  "scheduledFor": "2024-01-15T10:00:00Z"
}
```

**Response:**
```json
{
  "success": true,
  "scheduledPost": {
    "id": "uuid",
    "postContent": "...",
    "scheduledFor": "2024-01-15T10:00:00Z",
    "status": "pending",
    "createdAt": "2024-01-14T12:00:00Z"
  },
  "message": "Post scheduled successfully"
}
```

**Validations:**
- User must have Pro subscription
- LinkedIn account must be connected
- Scheduled time must be at least 5 minutes in the future

#### GET `/api/schedule`
Get all scheduled posts for the authenticated user

**Response:**
```json
[
  {
    "id": "uuid",
    "postContent": "...",
    "scheduledFor": "2024-01-15T10:00:00Z",
    "status": "pending",
    "linkedinPostId": null,
    "errorMessage": null,
    "createdAt": "2024-01-14T12:00:00Z",
    "updatedAt": "2024-01-14T12:00:00Z"
  }
]
```

#### PATCH `/api/schedule/[id]`
Update a scheduled post (only pending posts)

**Request:**
```json
{
  "postContent": "Updated content (optional)",
  "scheduledFor": "2024-01-15T11:00:00Z (optional)"
}
```

**Response:**
```json
{
  "success": true,
  "scheduledPost": { ... },
  "message": "Scheduled post updated successfully"
}
```

#### DELETE `/api/schedule/[id]`
Cancel a scheduled post

**Response:**
```json
{
  "success": true,
  "message": "Scheduled post deleted successfully"
}
```

#### POST `/api/schedule/process`
Manually trigger post processing (protected by CRON_SECRET)

**Headers:**
```
Authorization: Bearer YOUR_CRON_SECRET
```

**Response:**
```json
{
  "success": true,
  "message": "Scheduled posts processing triggered"
}
```

### UI Components

#### `components/SchedulePostModal.tsx`
Modal for selecting date and time to schedule a post

Features:
- Date picker (minimum: today)
- Time picker (local timezone)
- Validation (minimum 5 minutes in future)
- Post preview
- Loading states

#### `components/ScheduledPostsList.tsx`
Display list of scheduled posts

Features:
- Status badges (pending, posted, failed)
- Relative time display ("in 2 hours")
- Edit/delete actions for pending posts
- Expandable post content
- Error message display for failed posts

### Integration Points

#### Format Page (`app/format/page.tsx`)
- "Schedule Post" button (Pro only)
- Opens SchedulePostModal
- Redirects to dashboard after scheduling

#### Dashboard (`app/dashboard/page.tsx`)
- "Scheduled Posts" tab
- Lists all scheduled posts
- Edit/delete functionality
- Real-time status updates

## How It Works

### Scheduling Flow

1. User creates/formats a post
2. User clicks "Schedule Post" button
3. SchedulePostModal opens
4. User selects date and time
5. POST request to `/api/schedule/create`
6. Validation checks:
   - Pro subscription
   - LinkedIn connection
   - Future time (5+ minutes)
7. Record created in database with status "pending"
8. User redirected to dashboard

### Publishing Flow

1. node-cron runs every minute
2. Scheduler queries for pending posts where `scheduledFor <= now`
3. For each post:
   - Check LinkedIn connection
   - Refresh token if expired
   - Get LinkedIn user URN
   - Post to LinkedIn API
   - Update status to "posted" or "failed"
4. Logs results to console

### Error Handling

The scheduler handles various error scenarios:

- **LinkedIn not connected**: Status set to "failed" with error message
- **Token expired**: Attempts to refresh token, fails if unsuccessful
- **LinkedIn API error**: Status set to "failed" with API error details
- **Network errors**: Status set to "failed" with error message

Failed posts remain in the database for user review and can be manually deleted.

## Configuration

### Environment Variables

Required in `.env.local`:

```env
# LinkedIn OAuth
LINKEDIN_CLIENT_ID=your_client_id
LINKEDIN_CLIENT_SECRET=your_client_secret

# Cron Secret (for manual trigger endpoint)
CRON_SECRET=your_secret_key

# Database
DATABASE_URL=your_postgres_url
```

### Subscription Check

The scheduling feature checks for Pro subscription using:

```typescript
import { isPaidUser } from '@/lib/subscription';

if (!isPaidUser(user.subscriptionTier, user.subscriptionStatus, user.subscriptionEndsAt)) {
  // Deny access
}
```

## Testing

### Manual Testing

1. **Schedule a post:**
   - Login as Pro user
   - Go to Format page
   - Create content
   - Click "Schedule Post"
   - Select time 5+ minutes in future
   - Verify post appears in dashboard

2. **Manual trigger:**
   ```bash
   curl -X POST http://localhost:3000/api/schedule/process \
     -H "Authorization: Bearer YOUR_CRON_SECRET"
   ```

3. **Check logs:**
   - Watch console for scheduler logs
   - Look for "[Scheduler]" prefix

### Monitoring

The scheduler logs all activities:

```
[Scheduler] Initialized - checking for posts every minute
[Scheduler] Checking for posts to publish...
[Scheduler] Processing 2 post(s)
[Scheduler] Successfully posted abc123 to LinkedIn
[Scheduler] Post def456: LinkedIn not connected
```

## Limitations

1. **Minimum schedule time**: 5 minutes in the future
2. **Frequency**: Checks every minute (not real-time)
3. **Timezone**: Uses server timezone for scheduling
4. **Retry logic**: No automatic retry for failed posts
5. **Pro only**: Feature requires active Pro subscription

## Future Enhancements

Potential improvements:

- [ ] Retry logic for failed posts
- [ ] Email notifications for posted/failed posts
- [ ] Bulk scheduling
- [ ] Recurring posts
- [ ] Draft scheduling (schedule from saved drafts)
- [ ] Image support in scheduled posts
- [ ] Analytics for scheduled posts
- [ ] Timezone selection in UI
- [ ] Schedule limits per user

## Troubleshooting

### Posts not publishing

1. Check scheduler is running:
   ```bash
   # Look for initialization log in console
   [Scheduler] Initialized - checking for posts every minute
   ```

2. Check database:
   ```sql
   SELECT * FROM scheduled_posts WHERE status = 'pending';
   ```

3. Check LinkedIn connection:
   - Verify user has `linkedinAccessToken`
   - Check token expiry date

4. Check logs for errors:
   - Look for "[Scheduler]" logs
   - Check error messages in database

### Scheduler not starting

1. Verify import in `app/layout.tsx`:
   ```typescript
   import "@/lib/init-scheduler";
   ```

2. Check server-side only:
   ```typescript
   if (typeof window === 'undefined') {
     initializeScheduler();
   }
   ```

3. Restart development server:
   ```bash
   npm run dev
   ```

## Security Considerations

1. **CRON_SECRET**: Keep secret, use strong random value in production
2. **Token storage**: LinkedIn tokens stored encrypted in database
3. **Authorization**: All endpoints verify user authentication
4. **Rate limiting**: Consider adding rate limits to prevent abuse
5. **Input validation**: All inputs validated before processing

## Production Deployment

### Vercel/Serverless

⚠️ **Important**: node-cron requires a long-running process. For serverless platforms:

1. **Option A**: Use Vercel Cron (requires Vercel Pro)
   - Remove node-cron implementation
   - Add `vercel.json` with cron configuration
   - Use `/api/schedule/process` endpoint

2. **Option B**: External cron service
   - Use services like cron-job.org
   - Call `/api/schedule/process` endpoint every minute
   - Secure with CRON_SECRET

3. **Option C**: Dedicated server
   - Deploy to VPS or container platform
   - Keep node-cron implementation
   - Ensure process stays running

### Traditional Server

The current node-cron implementation works out of the box:

1. Deploy application
2. Ensure process manager (PM2, systemd) keeps app running
3. Monitor logs for scheduler activity
4. Set up alerts for failures

## Support

For issues or questions:
1. Check logs for error messages
2. Verify Pro subscription status
3. Confirm LinkedIn connection
4. Review this documentation
5. Contact support with error details
