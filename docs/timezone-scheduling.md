# Timezone Handling in HookedIn Scheduling

## Overview

HookedIn implements proper timezone conversion for post scheduling to ensure users can schedule posts in their local time, and they display correctly across different timezones.

---

## How It Works

### **User Flow**
1. User sets their timezone in Settings (e.g., "Asia/Karachi" - UTC+5)
2. User schedules a post for "8:00 AM" in the scheduler
3. System converts to UTC: `8:00 AM - 5 hours = 3:00 AM UTC`
4. Stores `03:00 UTC` in database
5. UI displays back: `03:00 UTC + 5 hours = 8:00 AM` ✅

### **Key Principle**
**Always store in UTC, display in user's local timezone**

---

## Implementation Details

### **Database Schema**

```sql
-- users table
CREATE TABLE users (
  ...
  timezone VARCHAR(50) DEFAULT 'UTC',  -- IANA timezone identifier
  country VARCHAR(50),                  -- Optional: for UI dropdown
  ...
);

-- scheduled_posts table
CREATE TABLE scheduled_posts (
  ...
  scheduled_for TIMESTAMP WITH TIME ZONE,  -- Always stored in UTC
  ...
);
```

### **Timezone Offset Map**

Location: `lib/mcp-scheduling.ts` and `app/api/schedule/create/route.ts`

```typescript
const TIMEZONE_OFFSETS: Record<string, number> = {
  'UTC': 0,
  'America/New_York': -5,    // EST
  'America/Los_Angeles': -8,  // PST
  'Europe/London': 0,         // GMT
  'Europe/Paris': 1,          // CET
  'Asia/Dubai': 4,            // GST
  'Asia/Karachi': 5,          // PKT (Pakistan)
  'Asia/Kolkata': 5.5,        // IST (India)
  'Asia/Shanghai': 8,         // CST (China)
  'Asia/Tokyo': 9,            // JST (Japan)
  'Australia/Sydney': 10,     // AEST
  // ... 70+ timezones total
};
```

**Note:** These are **standard time offsets** (no DST). For production, consider using a library like `luxon` or `date-fns-tz` for full DST support.

---

## Code Implementation

### **1. Timezone Conversion Function**

```typescript
/**
 * Convert local time to UTC
 * @param dateTimeStr - ISO format without timezone: "2026-08-30T08:00:00"
 * @param timezone - IANA timezone identifier: "Asia/Karachi"
 * @returns Date object in UTC
 */
function convertLocalToUTC(dateTimeStr: string, timezone: string): Date {
  const offset = TIMEZONE_OFFSETS[timezone] || 0;
  
  // Parse: "2026-08-30T08:00:00"
  const parts = dateTimeStr.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/);
  if (!parts) {
    throw new Error('Invalid datetime format');
  }
  
  const [, year, month, day, hour, minute, second] = parts.map(Number);
  
  // Create UTC date with adjusted hours
  // User in UTC+5 wants 8:00 → Store as 3:00 UTC (8 - 5)
  return new Date(Date.UTC(year, month - 1, day, hour - offset, minute, second));
}
```

### **2. MCP Schedule Tool** (`lib/mcp-scheduling.ts`)

```typescript
export async function schedulePost(userId?: string, data?: { content: string; scheduledFor?: string }) {
  // Get user's timezone
  const user = await prisma.users.findUnique({
    where: { id: userId },
    select: { timezone: true },
  });

  const userTimezone = user?.timezone || 'UTC';
  const dateStr = data.scheduledFor;
  
  let scheduledFor: Date;
  
  // Check for timezone offset like +05:00 or -08:00 (not date dashes)
  const hasTimezoneOffset = /[+-]\d{2}:\d{2}$/.test(dateStr);
  
  // If it has timezone info (Z or +/-HH:MM at end), parse as-is
  if (dateStr.endsWith('Z') || hasTimezoneOffset) {
    scheduledFor = new Date(dateStr);
  } else {
    // No timezone info - treat as user's local time and convert to UTC
    scheduledFor = convertLocalToUTC(dateStr, userTimezone);
  }
  
  // Store in database (will be stored as UTC)
  await prisma.scheduled_posts.create({
    data: {
      scheduled_for: scheduledFor,
      ...
    },
  });
}
```

### **3. UI Schedule API** (`app/api/schedule/create/route.ts`)

```typescript
export async function POST(req: NextRequest) {
  const user = await prisma.users.findUnique({
    where: { id: userId },
    select: { timezone: true },
  });

  const { scheduledFor } = await req.json();
  const userTimezone = user?.timezone || 'UTC';
  
  // Convert local time to UTC using same logic as MCP
  const scheduledDate = convertLocalToUTC(scheduledFor, userTimezone);
  
  await prisma.scheduled_posts.create({
    data: {
      scheduled_for: scheduledDate,
      ...
    },
  });
}
```

### **4. Display in UI** (Frontend)

```typescript
// When displaying scheduled posts
const scheduledPosts = await prisma.scheduled_posts.findMany({
  where: { user_id: userId },
});

// Convert UTC to user's local timezone for display
scheduledPosts.map(post => ({
  ...post,
  displayTime: formatInTimezone(
    post.scheduled_for, 
    user.timezone, 
    'MMM dd, h:mm a'
  )
}));
```

---

## Critical Bug Fixed (August 2026)

### **The Problem**
Original code checked `dateStr.includes('-')` to detect timezone offsets, but ISO date strings like `"2026-08-30T08:00:00"` contain `-` in the date part (`2026-08-30`), causing incorrect timezone detection.

**Result:** All times were stored as-is without conversion.

### **The Fix**
Changed to use regex pattern `/[+-]\d{2}:\d{2}$/` that specifically matches timezone offsets like `+05:00` or `-08:00` at the **end** of the string only.

```typescript
// ❌ WRONG - matches date dashes
if (dateStr.includes('-')) {
  scheduledFor = new Date(dateStr); // No conversion!
}

// ✅ CORRECT - matches only timezone offsets at end
const hasTimezoneOffset = /[+-]\d{2}:\d{2}$/.test(dateStr);
if (dateStr.endsWith('Z') || hasTimezoneOffset) {
  scheduledFor = new Date(dateStr);
} else {
  scheduledFor = convertLocalToUTC(dateStr, userTimezone); // Proper conversion
}
```

---

## Testing Scenarios

### **Test Case 1: Pakistan User (UTC+5)**

**Input:**
- User timezone: `Asia/Karachi` (UTC+5)
- Schedule time: `2026-08-30T08:00:00` (8:00 AM local)

**Expected:**
- Stored in DB: `2026-08-30T03:00:00.000Z` (3:00 AM UTC)
- Displayed in UI: `Aug 30, 8:00 AM`

**SQL Verification:**
```sql
SELECT 
  scheduled_for,
  scheduled_for AT TIME ZONE 'UTC' as utc_time,
  scheduled_for AT TIME ZONE 'Asia/Karachi' as local_time
FROM scheduled_posts 
WHERE id = 'test-id';

-- Result:
-- scheduled_for: 2026-08-30 03:00:00+00
-- utc_time: 2026-08-30 03:00:00
-- local_time: 2026-08-30 08:00:00 ✅
```

### **Test Case 2: New York User (UTC-5)**

**Input:**
- User timezone: `America/New_York` (UTC-5)
- Schedule time: `2026-08-30T15:00:00` (3:00 PM local)

**Expected:**
- Stored in DB: `2026-08-30T20:00:00.000Z` (8:00 PM UTC)
- Calculation: 15:00 - (-5) = 15:00 + 5 = 20:00 UTC

### **Test Case 3: UTC User**

**Input:**
- User timezone: `UTC`
- Schedule time: `2026-08-30T12:00:00`

**Expected:**
- Stored in DB: `2026-08-30T12:00:00.000Z` (same, no conversion)

---

## Common Issues & Solutions

### **Issue 1: Wrong Time Displayed**

**Symptom:** Scheduled for 8:00 AM but displays as 1:00 PM

**Cause:** Timezone not being converted, stored as UTC, then UI adds offset again
- Stored: 8:00 UTC
- Display: 8:00 UTC + 5 hours = 1:00 PM ❌

**Solution:** Ensure `convertLocalToUTC()` is called before storing

---

### **Issue 2: "Cannot schedule in the past" Error**

**Cause:** Timezone conversion makes the UTC time earlier than current UTC time

**Example:**
- Current time: 8:00 AM UTC (1:00 PM Pakistan)
- User schedules: 9:00 AM Pakistan
- Converts to: 4:00 AM UTC (in the past!) ❌

**Solution:** Validate against user's local time before conversion

```typescript
// Validate in user's timezone first
const localNow = new Date(); // Server time in UTC
const userOffset = TIMEZONE_OFFSETS[userTimezone] || 0;
const userNow = new Date(localNow.getTime() + userOffset * 60 * 60 * 1000);

if (scheduledForLocal <= userNow) {
  throw new Error('Cannot schedule in the past');
}
```

---

### **Issue 3: Daylight Saving Time (DST)**

**Current Limitation:** Our offset map uses standard time only, doesn't account for DST.

**Example:**
- New York: UTC-5 (EST) in winter, UTC-4 (EDT) in summer
- Our map always uses -5

**Impact:** Posts scheduled during DST will be 1 hour off

**Future Solution:** Use a proper timezone library:

```typescript
import { zonedTimeToUtc } from 'date-fns-tz';

const scheduledFor = zonedTimeToUtc(dateTimeStr, userTimezone);
```

---

## Settings Configuration

### **User Settings Page**

Location: `app/settings/page.tsx`

**Country-to-Timezone Mapping:**

```typescript
const COUNTRY_TIMEZONES: Record<string, string> = {
  'United States': 'America/New_York',
  'United Kingdom': 'Europe/London',
  'Pakistan': 'Asia/Karachi',
  'India': 'Asia/Kolkata',
  'China': 'Asia/Shanghai',
  'Japan': 'Asia/Tokyo',
  'Australia': 'Australia/Sydney',
  // ... 70+ countries
};
```

**UI Features:**
1. Country dropdown (auto-selects timezone)
2. Timezone dropdown (allows manual override)
3. Saved to `users.timezone` and `users.country`

---

## API Endpoints

### **POST /api/schedule/create**

**Request:**
```json
{
  "postContent": "Hello LinkedIn!",
  "scheduledFor": "2026-08-30T08:00:00",  // Local time, no timezone
  "postAsPage": false
}
```

**Response:**
```json
{
  "success": true,
  "scheduledPost": {
    "id": "uuid",
    "scheduledFor": "2026-08-30T03:00:00.000Z",  // Converted to UTC
    "status": "pending"
  }
}
```

### **MCP Tool: schedule_post**

**Input:**
```json
{
  "content": "Hello LinkedIn!",
  "scheduledFor": "2026-08-30T08:00:00"  // Local time
}
```

**Output:**
```json
{
  "success": true,
  "scheduledId": "uuid",
  "scheduledFor": "2026-08-30T03:00:00.000Z",  // UTC
  "message": "Post scheduled for 8/30/2026, 3:00:00 AM"
}
```

---

## Database Queries

### **Get Scheduled Posts (with timezone conversion)**

```sql
-- For Pakistan user (UTC+5)
SELECT 
  id,
  post_content,
  scheduled_for AT TIME ZONE 'Asia/Karachi' as display_time,
  status
FROM scheduled_posts
WHERE user_id = 'user-uuid'
ORDER BY scheduled_for ASC;
```

### **Check Pending Posts (for scheduler)**

```sql
-- Posts ready to publish (in UTC)
SELECT *
FROM scheduled_posts
WHERE status = 'pending'
  AND scheduled_for <= NOW()  -- NOW() is in UTC
ORDER BY scheduled_for ASC
LIMIT 100;
```

---

## Frontend Display

### **Schedule Modal** (`components/ScheduleModal.tsx`)

```typescript
// When editing existing post
const editingPost = scheduledPosts.find(p => p.id === editingPostId);

// Display in user's timezone (already converted by backend)
const displayTime = editingPost.scheduled_for; // "2026-08-30T08:00:00"

// When user submits, send as-is (backend will convert)
await fetch('/api/schedule/create', {
  body: JSON.stringify({
    scheduledFor: displayTime  // No timezone suffix
  })
});
```

### **Dashboard Display**

```typescript
// Format for display
const formatScheduledTime = (utcTime: string, timezone: string) => {
  const offset = TIMEZONE_OFFSETS[timezone] || 0;
  const date = new Date(utcTime);
  const localDate = new Date(date.getTime() + offset * 60 * 60 * 1000);
  
  return localDate.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  });
};

// Example: "Aug 30, 8:00 AM"
```

---

## Migration Guide

If you have existing scheduled posts stored without proper timezone conversion:

```sql
-- Step 1: Identify affected posts
SELECT 
  sp.id,
  sp.scheduled_for,
  u.timezone,
  CASE 
    WHEN u.timezone = 'Asia/Karachi' THEN sp.scheduled_for - INTERVAL '5 hours'
    WHEN u.timezone = 'America/New_York' THEN sp.scheduled_for + INTERVAL '5 hours'
    -- Add other timezones
  END as corrected_time
FROM scheduled_posts sp
JOIN users u ON sp.user_id = u.id
WHERE sp.status = 'pending'
  AND sp.created_at < '2026-08-30';  -- Before fix was deployed

-- Step 2: Backup
CREATE TABLE scheduled_posts_backup AS 
SELECT * FROM scheduled_posts WHERE status = 'pending';

-- Step 3: Apply correction (manually review first!)
-- DO NOT run blindly - verify your timezone logic!
```

---

## Future Improvements

### **1. Full DST Support**

Replace manual offset map with proper library:

```bash
npm install date-fns-tz
```

```typescript
import { zonedTimeToUtc, utcToZonedTime, format } from 'date-fns-tz';

// Convert to UTC
const utcDate = zonedTimeToUtc('2026-08-30 08:00:00', 'Asia/Karachi');

// Convert to display
const localDate = utcToZonedTime(utcDate, 'Asia/Karachi');
const formatted = format(localDate, 'MMM dd, h:mm a', { timeZone: 'Asia/Karachi' });
```

### **2. Timezone Auto-Detection**

Use browser's timezone:

```typescript
const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
// Returns: "Asia/Karachi"
```

### **3. Smart Scheduling**

Suggest optimal times based on user's timezone:

```typescript
// Best times for LinkedIn: 8-10 AM, 12-1 PM, 5-6 PM (user's local time)
const optimalHours = [8, 9, 12, 17];
```

---

## Checklist for Developers

When adding new scheduling features:

- [ ] Always retrieve user's timezone from database
- [ ] Use `convertLocalToUTC()` for incoming times without timezone
- [ ] Store all times in UTC in database
- [ ] Convert back to user's timezone for display
- [ ] Test with multiple timezones (positive and negative offsets)
- [ ] Validate times aren't in the past (in user's local time)
- [ ] Handle edge cases (midnight, DST transitions)
- [ ] Log timezone conversions for debugging

---

## References

- **IANA Timezone Database:** https://www.iana.org/time-zones
- **PostgreSQL Timezone Support:** https://www.postgresql.org/docs/current/datatype-datetime.html
- **Date-fns-tz Documentation:** https://github.com/marnusw/date-fns-tz
- **Luxon (alternative):** https://moment.github.io/luxon/

---

**Last Updated:** August 30, 2026  
**Version:** 1.0  
**Maintained by:** HookedIn Development Team
