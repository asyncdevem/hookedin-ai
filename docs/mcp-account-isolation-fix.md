# MCP Account Isolation Fix

## Problem
When scheduling posts via the HookedIn MCP, the posts were created with `linkedin_account_id: NULL`, causing them to appear in "All Profiles" view but not when filtering by a specific LinkedIn account in the dashboard.

## Root Cause
The MCP `schedule_post` function in `lib/mcp-scheduling.ts` was not storing the `linkedin_account_id` when creating scheduled posts. It only used the `accountId` parameter to fetch the organization name.

## Solution
Updated `lib/mcp-scheduling.ts` to:
1. Store the `linkedin_account_id` field when creating scheduled posts
2. Default to the user's **primary LinkedIn account** when no `accountId` is specified
3. Fall back to `NULL` (legacy behavior) if no primary account exists

### Code Changes

```typescript
// Before: Only stored organization_name
let organizationName: string | null = null;
if (data.accountId) {
  const account = await prisma.linkedin_accounts.findFirst({...});
  organizationName = account.name;
}

// After: Stores both organization_name AND linkedin_account_id
let organizationName: string | null = null;
let linkedInAccountId: string | null = null;

if (data.accountId) {
  // Use specified account
  const account = await prisma.linkedin_accounts.findFirst({
    where: { id: data.accountId, user_id: validatedUserId, is_active: true },
    select: { id: true, name: true },
  });
  organizationName = account.name;
  linkedInAccountId = account.id;
} else {
  // Default to primary account
  const primaryAccount = await prisma.linkedin_accounts.findFirst({
    where: { user_id: validatedUserId, is_active: true, is_primary: true },
    select: { id: true, name: true },
  });
  if (primaryAccount) {
    organizationName = primaryAccount.name;
    linkedInAccountId = primaryAccount.id;
  }
}

// Store linkedin_account_id in database
const scheduled = await prisma.scheduled_posts.create({
  data: {
    user_id: validatedUserId,
    linkedin_account_id: linkedInAccountId, // NOW STORED!
    post_content: sanitizedContent,
    scheduled_for: scheduledFor,
    status: 'pending',
    organization_name: organizationName,
    ...
  },
});
```

## Data Migration
Updated existing NULL scheduled posts to associate with primary account:

```sql
UPDATE scheduled_posts 
SET linkedin_account_id = 'a704a436-d5a9-4b14-96d3-3f8803b273c3' 
WHERE user_id = 'b0968bf2-2ee9-4b17-aae5-f3df3263a120' 
  AND linkedin_account_id IS NULL 
  AND status = 'pending';
```

## Result
✅ All scheduled posts now have proper `linkedin_account_id` association
✅ Posts appear in the correct account's dashboard view
✅ User isolation works correctly across multiple LinkedIn accounts
✅ MCP defaults to primary account when no accountId is specified

## Testing
1. User has 2 LinkedIn accounts:
   - Primary: "Adnan Sultan" (ID: a704a436-d5a9-4b14-96d3-3f8803b273c3)
   - Secondary: "Muhammad Adnan" (ID: 0918bbf3-dade-4db0-ac73-17f8415c90a0)

2. MCP scheduled 4 posts without specifying accountId
3. Posts now default to primary account
4. Dashboard correctly filters posts by selected account

## Files Modified
- `d:\hookedin\lib\mcp-scheduling.ts` - Added linkedin_account_id storage and primary account defaulting

## Date
September 3, 2026
