# Platform Admin Documentation

## Overview

The **Platform Admin** system in HookedIn provides secure, privileged access for managing the entire platform at a system level. This is separate from the regular admin role and is specifically designed for the platform owner.

## Platform Admin vs Regular Admin

| Feature | Regular Admin | Platform Admin |
|---------|---------------|----------------|
| User Management | ✅ View/manage users | ✅ Full user management |
| Blog Management | ✅ Create/edit blogs | ✅ Full blog control |
| Payment Proofs | ✅ Review/approve | ✅ Review/approve |
| Pricing Config | ✅ Adjust pricing | ✅ Adjust pricing |
| **Subscription Management** | ❌ | ✅ Create/renew/upgrade |
| **Direct Database Access** | ❌ | ✅ Via secure APIs |
| **System Cron Jobs** | ❌ | ✅ Monitor/trigger |
| **Platform Analytics** | ❌ | ✅ Full system metrics |
| Access | `/admin` routes | `/platform-admin` routes |

## Access Control

### Who is the Platform Admin?

Only **info.adnansultan@gmail.com** has platform admin privileges. This is enforced at:

1. **Database Level**: `users.is_platform_admin = true`
2. **API Level**: `lib/platform-admin-auth.ts` middleware
3. **Frontend Level**: Email check in layout components

### Security Features

- **JWT Token Required**: All API calls require valid JWT
- **Database Verification**: Email and `is_platform_admin` flag checked on every request
- **Audit Logging**: All platform admin actions logged to `activity_logs` with prefix `PLATFORM_ADMIN:`
- **Separate Route Namespace**: `/platform-admin` vs `/admin` routes
- **Visual Distinction**: Blue/indigo theme to distinguish from regular admin

## Core Features

### 1. Subscription Management

**Location**: `/platform-admin/subscriptions`

**Capabilities**:
- View all users with subscription details
- Create new subscriptions (assign tier, billing period, credits)
- Renew existing subscriptions
- Upgrade users to higher tiers
- Manually adjust credits or scheduling limits
- Filter by tier, search by email/name

**How It Works**:

```typescript
// Create/Renew/Upgrade a subscription
POST /api/platform-admin/subscriptions
{
  "action": "create" | "renew" | "upgrade",
  "userId": "user_id",
  "tier": "byok" | "starter" | "pro" | "business",
  "billingPeriod": "monthly" | "quarterly" | "biannual" | "annual",
  "startDate": "2026-09-01",
  "credits": 150
}

// Manually adjust credits or limits
PUT /api/platform-admin/subscriptions
{
  "userId": "user_id",
  "credits": 300,  // Optional: set new credit balance
  "schedulingLimit": 100,  // Optional: adjust scheduling quota
  "extendDays": 30  // Optional: extend subscription by N days
}
```

**Billing Period Calculation**:
- **Monthly**: +1 month
- **Quarterly**: +3 months
- **Biannual**: +6 months
- **Annual**: +12 months

**Scheduling Limits by Tier**:
- Free: 10 posts/month
- BYOK: 50 posts/month
- Starter: 50 posts/month
- Pro: Unlimited (999999)
- Business: Unlimited (999999)

### 2. Platform Dashboard

**Location**: `/platform-admin`

**Metrics Displayed**:
- Total Users (active, paid, free breakdown)
- Monthly Recurring Revenue (MRR)
- Credits Distributed (this month)
- Scheduled Posts (active count)
- Tier Breakdown (users per tier)
- Recent Platform Admin Activities

**Quick Actions**:
- Manage Subscriptions
- User Management
- Pricing Configuration

**System Tools**:
- Cron Job Status (credit reset, scheduling reset)
- QStash configuration info

### 3. QStash Cron Jobs

HookedIn uses **Upstash QStash** for reliable monthly cron jobs.

#### Credit Reset Cron

**Endpoint**: `/api/cron/reset-credits`  
**Schedule**: `0 0 1 * *` (1st of month, 00:00 UTC)  
**Purpose**: Distribute monthly credits to active subscribers

**Logic**:
1. Fetch all users with `subscription_status = 'active'` and tier != 'free'
2. Check if `subscription_end_date` has passed → mark as expired
3. Check if `credits_reset_date` <= now → skip if not time yet
4. Grant monthly credits based on tier from `pricing_config.monthly_credits`
5. Set `credits_reset_date` to 1st of next month
6. Log activity as `CREDITS_RESET_MONTHLY`

**Edge Cases Handled**:
- Expired subscriptions → marked as `expired`, no credits granted
- BYOK tier → gets 999999 (unlimited) credits
- Reset date check → prevents double-crediting if cron runs twice

#### Scheduling Count Reset Cron

**Endpoint**: `/api/cron/reset-scheduling-count`  
**Schedule**: `5 0 1 * *` (1st of month, 00:05 UTC)  
**Purpose**: Reset monthly scheduling quota

**Logic**:
1. Fetch all active users with `scheduling_limit` != null
2. Set `scheduled_posts_count = 0` for all users
3. Log activity as `SCHEDULING_COUNT_RESET_MONTHLY`

**Why 00:05 UTC?**: Runs 5 minutes after credit reset to avoid race conditions.

## QStash Setup

### Prerequisites

1. Sign up at [Upstash](https://upstash.com/)
2. Create a QStash project
3. Get your API credentials

### Configuration

Add to `.env`:

```bash
QSTASH_URL=https://qstash.upstash.io
QSTASH_TOKEN=your_qstash_token_here
QSTASH_CURRENT_SIGNING_KEY=your_current_signing_key_here
QSTASH_NEXT_SIGNING_KEY=your_next_signing_key_here
```

### Creating Schedules in QStash

1. Go to QStash Dashboard → Schedules
2. Click "Create Schedule"

**Credit Reset Schedule**:
- **Name**: Monthly Credit Reset
- **Destination**: `https://yourdomain.com/api/cron/reset-credits`
- **Schedule**: `0 0 1 * *` (Cron expression)
- **Method**: POST
- **Headers**: None needed (signature verification built-in)

**Scheduling Reset Schedule**:
- **Name**: Monthly Scheduling Reset
- **Destination**: `https://yourdomain.com/api/cron/reset-scheduling-count`
- **Schedule**: `5 0 1 * *` (Cron expression)
- **Method**: POST

### Testing Cron Jobs Locally

Both cron endpoints support GET requests in development mode:

```bash
# Test credit reset (development only)
curl http://localhost:3000/api/cron/reset-credits

# Test scheduling reset (development only)
curl http://localhost:3000/api/cron/reset-scheduling-count
```

In production, these will return 403 Forbidden for GET requests.

## Database Schema

### New Fields Added

**users table**:
```sql
is_platform_admin BOOLEAN DEFAULT false  -- Platform admin flag
billing_period VARCHAR(20) DEFAULT 'monthly'  -- monthly/quarterly/biannual/annual
scheduling_limit INTEGER  -- Max scheduled posts per month
scheduled_posts_count INTEGER DEFAULT 0  -- Current month usage
```

**pricing_config table** (multi-period fields):
```sql
monthly_price DOUBLE PRECISION  -- Price per month
quarterly_price DOUBLE PRECISION  -- Price for 3 months
biannual_price DOUBLE PRECISION  -- Price for 6 months
annual_price DOUBLE PRECISION  -- Price for 12 months
monthly_credits INTEGER  -- Credits distributed per month
```

## API Reference

### Platform Admin APIs

All platform admin APIs require:
- Valid JWT token in `Authorization: Bearer <token>` header
- User must have `is_platform_admin = true`

#### GET /api/platform-admin/dashboard

Fetch system-wide statistics.

**Response**:
```json
{
  "totalUsers": 150,
  "activePaidUsers": 45,
  "freeUsers": 105,
  "monthlyRecurringRevenue": 855,
  "totalCreditsDistributed": 13500,
  "totalScheduledPosts": 234,
  "tierBreakdown": {
    "free": 105,
    "byok": 5,
    "starter": 20,
    "pro": 15,
    "business": 5
  },
  "recentActivities": [...]
}
```

#### GET /api/platform-admin/subscriptions

Fetch all users with subscription details.

**Response**:
```json
{
  "users": [
    {
      "id": "user_id",
      "email": "user@example.com",
      "name": "John Doe",
      "subscription_tier": "pro",
      "subscription_status": "active",
      "billing_period": "monthly",
      "subscription_start_date": "2026-09-01T00:00:00Z",
      "subscription_end_date": "2026-10-01T00:00:00Z",
      "credits_remaining": 300,
      "credits_total": 300,
      "scheduling_limit": 999999,
      "scheduled_posts_count": 12,
      "is_active": true
    }
  ]
}
```

#### POST /api/platform-admin/subscriptions

Create, renew, or upgrade a subscription.

**Request**:
```json
{
  "action": "create",
  "userId": "user_id",
  "tier": "pro",
  "billingPeriod": "quarterly",
  "startDate": "2026-09-01",
  "credits": 300
}
```

**Response**:
```json
{
  "message": "Subscription created successfully",
  "user": { ... }
}
```

#### PUT /api/platform-admin/subscriptions

Manually adjust credits or subscription details.

**Request**:
```json
{
  "userId": "user_id",
  "credits": 500,
  "schedulingLimit": 100,
  "extendDays": 30
}
```

## Workflows

### New User Subscription Flow

1. User signs up → automatically gets `free` tier
2. User contacts platform admin for paid subscription
3. Platform admin:
   - Goes to `/platform-admin/subscriptions`
   - Clicks "Create Subscription"
   - Fills in: User ID, Tier, Billing Period, Start Date, Credits
   - Confirms → API creates subscription
4. User receives:
   - `subscription_tier` updated
   - `subscription_status = 'active'`
   - `credits_remaining` = granted credits
   - `scheduling_limit` based on tier
   - `subscription_end_date` calculated from billing period

### Renewal Flow

1. User's subscription approaches end date
2. Platform admin:
   - Goes to `/platform-admin/subscriptions`
   - Searches for user by email
   - Clicks "Renew" button
   - Confirms renewal (pre-filled with current tier/period)
3. System:
   - Sets new `subscription_start_date` = old `subscription_end_date`
   - Calculates new `subscription_end_date` based on billing period
   - Grants monthly credits
   - Logs action to `activity_logs`

### Upgrade Flow

1. User wants to upgrade tier (e.g., Starter → Pro)
2. Platform admin:
   - Clicks "Upgrade" on user row
   - Selects new tier (Pro)
   - Confirms upgrade
3. System:
   - Updates `subscription_tier`
   - Updates `credits_remaining` and `credits_total` to new tier's allocation
   - Updates `scheduling_limit` to new tier's limit
   - Keeps existing `subscription_end_date` (upgrade doesn't reset period)

## Audit & Compliance

### Activity Logging

All platform admin actions are logged with:
- **Action Prefix**: `PLATFORM_ADMIN:`
- **User ID**: Platform admin's ID
- **Metadata**: JSON with action details (target user, tier, amounts, etc.)
- **IP Address**: Requester's IP
- **User Agent**: Browser/client info
- **Timestamp**: Auto-generated

**Example Log Entry**:
```json
{
  "id": "log_xxx",
  "user_id": "platform_admin_id",
  "action": "PLATFORM_ADMIN: CREATE_SUBSCRIPTION",
  "metadata": {
    "targetUserId": "user_id",
    "targetUserEmail": "user@example.com",
    "tier": "pro",
    "billingPeriod": "quarterly",
    "startDate": "2026-09-01T00:00:00Z",
    "endDate": "2026-12-01T00:00:00Z",
    "creditsGranted": 300
  },
  "ip_address": "123.45.67.89",
  "user_agent": "Mozilla/5.0...",
  "created_at": "2026-09-01T10:30:00Z"
}
```

### Querying Audit Logs

```sql
-- All platform admin actions
SELECT * FROM activity_logs
WHERE action LIKE 'PLATFORM_ADMIN:%'
ORDER BY created_at DESC;

-- Subscription creations only
SELECT * FROM activity_logs
WHERE action = 'PLATFORM_ADMIN: CREATE_SUBSCRIPTION'
ORDER BY created_at DESC;

-- Actions by specific admin
SELECT * FROM activity_logs
WHERE user_id = 'platform_admin_id'
  AND action LIKE 'PLATFORM_ADMIN:%'
ORDER BY created_at DESC;
```

## Security Best Practices

1. **Never share platform admin credentials**
2. **Use strong JWT secrets** (32+ characters, randomized)
3. **Rotate QStash signing keys** periodically
4. **Monitor activity logs** for suspicious actions
5. **Use HTTPS in production** (QStash requires it)
6. **Keep database backups** before bulk operations
7. **Test in development** before making production changes

## Troubleshooting

### Cron Job Not Running

**Symptom**: Credits not resetting on 1st of month

**Checks**:
1. Verify QStash schedule is active
2. Check QStash logs in dashboard
3. Ensure endpoint URL is correct and accessible
4. Verify `QSTASH_CURRENT_SIGNING_KEY` matches QStash dashboard
5. Check server logs for errors

**Manual Trigger** (development):
```bash
curl http://localhost:3000/api/cron/reset-credits
```

### Platform Admin Access Denied

**Symptom**: "Access denied: Platform admin privileges required"

**Checks**:
1. Verify email is exactly `info.adnansultan@gmail.com`
2. Check database: `SELECT is_platform_admin FROM users WHERE email = 'info.adnansultan@gmail.com'`
3. Ensure JWT token is valid and not expired
4. Clear browser localStorage and re-login

### Subscription Not Created

**Symptom**: API returns error when creating subscription

**Checks**:
1. Verify user ID exists
2. Check tier is valid: `byok`, `starter`, `pro`, or `business`
3. Ensure billing period is valid: `monthly`, `quarterly`, `biannual`, or `annual`
4. Verify start date format: `YYYY-MM-DD`
5. Check server logs for detailed error

## Future Enhancements

- [ ] **Stripe Integration**: Automate subscription management
- [ ] **Bulk Operations**: Update multiple subscriptions at once
- [ ] **Revenue Analytics**: Revenue trends, churn rate, LTV
- [ ] **Automated Renewal Reminders**: Email users before expiration
- [ ] **Subscription Pausing**: Pause subscriptions without losing data
- [ ] **Proration**: Calculate prorated charges for mid-cycle changes

---

**Last Updated**: September 1, 2026  
**Version**: 1.0  
**Maintained by**: Platform Team
