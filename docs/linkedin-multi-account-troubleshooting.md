# LinkedIn Multi-Account Troubleshooting Guide

## Overview
This guide covers common issues with LinkedIn multi-account integration and their solutions.

## Issues Fixed (September 3, 2026)

### 1. Posts Not Updating When Switching Accounts

**Symptom:**
- User switches between LinkedIn accounts
- Post list doesn't update
- Shows 0 posts on all accounts or same posts on all

**Root Cause:**
- Primary account was auto-selected on page load
- Posts with `linkedin_account_id = NULL` didn't match any specific account filter
- Filter logic was too strict (NULL vs specific ID)

**Solution:**
- Removed auto-selection of primary account on dashboard load
- Changed "All Profiles" filter to show ALL posts (not just NULL)
- Migrated existing NULL posts to primary account

**Files Modified:**
- `components/LinkedInProfileSwitcher.tsx` - Removed auto-selection useEffect
- `app/api/posts/route.ts` - Updated filter logic for "All Profiles"
- Database: Assigned NULL posts to primary account

### 2. LinkedIn Avatars Not Loading

**Symptom:**
- Profile photos show as initials instead of actual photos
- Browser console shows CSP violation error
- Error: `img-src 'self' blob: data: https://*.linkedin.com`

**Root Cause:**
LinkedIn stores profile photos on `media.licdn.com` (CDN domain), but CSP only allowed `*.linkedin.com`. The domains are different:
- ✅ Allowed: `*.linkedin.com` (e.g., `www.linkedin.com`, `api.linkedin.com`)
- ❌ Blocked: `*.licdn.com` (e.g., `media.licdn.com`, `static.licdn.com`)

**Solution:**
Added `https://*.licdn.com` to CSP `img-src` directive in `next.config.ts`:

```typescript
// Before
"img-src 'self' blob: data: https://*.linkedin.com"

// After
"img-src 'self' blob: data: https://*.linkedin.com https://*.licdn.com"
```

**Files Modified:**
- `next.config.ts` - Both development and production CSP policies

### 3. Avatar Not Updated During Reconnect

**Symptom:**
- User clicks "Reconnect" button
- Tokens are refreshed but avatar stays old/broken
- Profile data not synced with latest LinkedIn info

**Root Cause:**
OAuth callback only updated access tokens during reconnect, not profile data.

**Solution:**
Modified `app/api/auth/linkedin/callback/route.ts` to update profile data:

```typescript
// Before
await prisma.linkedin_accounts.update({
  where: { id: existingLinkedInAccount.id },
  data: {
    access_token: tokenData.access_token,
    refresh_token: tokenData.refresh_token,
    token_expiry: tokenExpiry,
    is_active: true,
    updated_at: new Date(),
  },
});

// After
await prisma.linkedin_accounts.update({
  where: { id: existingLinkedInAccount.id },
  data: {
    name: profileDataToCache.name,           // ✅ Added
    email: linkedinUser.email,                // ✅ Added
    avatar: profileDataToCache.avatar,        // ✅ Added
    access_token: tokenData.access_token,
    refresh_token: tokenData.refresh_token,
    token_expiry: tokenExpiry,
    is_active: true,
    updated_at: new Date(),
  },
});
```

## Post Filtering Behavior

### Current Logic (After Fix)

| View Selected | Filter Behavior |
|--------------|-----------------|
| **All Profiles** | Shows ALL posts from ALL accounts (including NULL) |
| **Specific Account** | Shows only posts assigned to that account |
| **No accounts connected** | Shows prompt to connect LinkedIn |

### Filter Implementation

```typescript
// app/api/posts/route.ts
if (accountId && accountId !== 'all') {
  // Specific account
  whereClause = {
    user_id: userId,
    linkedin_account_id: accountId
  };
} else if (accountId === 'all') {
  // All Profiles - show everything
  whereClause = {
    user_id: userId
  };
} else {
  // No filter
  whereClause = { user_id: userId };
}
```

## Database Schema

### linkedin_accounts Table

```sql
CREATE TABLE linkedin_accounts (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id),
  linkedin_id TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT,
  avatar TEXT,                    -- LinkedIn CDN URL
  access_token TEXT NOT NULL,
  refresh_token TEXT,
  token_expiry TIMESTAMP,
  is_primary BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  account_type TEXT DEFAULT 'personal',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

### posts Table

```sql
CREATE TABLE posts (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id),
  linkedin_account_id UUID REFERENCES linkedin_accounts(id), -- Can be NULL
  title TEXT,
  raw_content TEXT,
  formatted_content TEXT NOT NULL,
  post_type TEXT,
  tone TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

## Migrating Existing NULL Posts

If users have posts with `linkedin_account_id = NULL`, migrate them to primary account:

```sql
-- Find primary account for user
SELECT id FROM linkedin_accounts 
WHERE user_id = 'USER_ID' AND is_primary = true;

-- Update draft posts
UPDATE posts 
SET linkedin_account_id = 'PRIMARY_ACCOUNT_ID'
WHERE user_id = 'USER_ID' AND linkedin_account_id IS NULL;

-- Update scheduled posts
UPDATE scheduled_posts 
SET linkedin_account_id = 'PRIMARY_ACCOUNT_ID'
WHERE user_id = 'USER_ID' AND linkedin_account_id IS NULL;
```

Or use Prisma MCP (as done in the fix):

```typescript
await prisma.posts.update({
  where: {
    user_id: userId,
    linkedin_account_id: null
  },
  data: {
    linkedin_account_id: primaryAccountId
  }
});
```

## Testing Checklist

### Multi-Account Switching
- [ ] Can connect multiple LinkedIn accounts (based on tier)
- [ ] "All Profiles" shows all posts from all accounts
- [ ] Selecting specific account filters posts correctly
- [ ] Switching between accounts updates post list
- [ ] Post count badges match filtered results

### Avatar Loading
- [ ] Primary account avatar loads correctly
- [ ] Secondary account avatars load correctly
- [ ] No CSP violations in browser console
- [ ] Avatars load from both domains:
  - `https://*.linkedin.com`
  - `https://*.licdn.com`

### Reconnect Flow
- [ ] "Reconnect" button updates tokens
- [ ] Avatar is refreshed from LinkedIn
- [ ] Name and email are updated
- [ ] No duplicate accounts created
- [ ] `updated_at` timestamp is current

## Common Errors

### 1. CSP Violation for Images

```
Loading the image 'https://media.licdn.com/...' violates the following 
Content Security Policy directive: "img-src 'self' blob: data: 
https://*.linkedin.com"
```

**Fix:** Add `https://*.licdn.com` to CSP policy.

### 2. Posts Not Filtering by Account

**Symptoms:**
- All posts show on every account
- Switching accounts doesn't change post list

**Debug:**
```typescript
// Check API logs
console.log('[API /posts GET] AccountId filter:', accountId);
console.log('[API /posts GET] Where clause:', whereClause);
console.log('[API /posts GET] Posts returned:', posts.length);
```

**Fix:** Verify `linkedInAccountId` state is being passed correctly to API.

### 3. Avatar Stays as Initials After Reconnect

**Symptoms:**
- "Reconnect" succeeds but avatar doesn't update
- Database has old/expired avatar URL

**Debug:**
```sql
SELECT avatar, updated_at FROM linkedin_accounts 
WHERE id = 'ACCOUNT_ID';
```

**Fix:** Ensure OAuth callback updates profile data, not just tokens.

## Environment Variables

Required for LinkedIn OAuth and avatar loading:

```env
LINKEDIN_CLIENT_ID=your_client_id
LINKEDIN_CLIENT_SECRET=your_client_secret
LINKEDIN_REDIRECT_URI=https://yourdomain.com/api/auth/linkedin/callback

# For development
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## Security Notes

### CSP Configuration
- LinkedIn photos use CDN domain (`*.licdn.com`)
- Avatar URLs have expiry timestamps (`e=1790208000`)
- URLs include signature tokens (`t=HemhMrnMx5tVgsW9RK_UQFhYQSdW6QLpuKQQOzLiBkg`)
- CSP must allow both `*.linkedin.com` and `*.licdn.com`

### Token Security
- Access tokens stored encrypted in database
- Refresh tokens used to get new access tokens
- Token expiry tracked in `token_expiry` field
- Reconnect refreshes tokens and profile data

## Related Documentation

- [Multi-Account LinkedIn Integration](./multi-account-linkedin.md)
- [OAuth Flow Documentation](./oauth-flow.md)
- [Content Security Policy Guide](./security-csp.md)
- [AGENTS.md](../AGENTS.md) - Business requirements

## Changelog
- **2026-09-03**: Initial document created
- **2026-09-03**: Fixed multi-account switching bug
- **2026-09-03**: Fixed CSP avatar loading issue
- **2026-09-03**: Fixed reconnect profile update

---

**Last Updated**: September 3, 2026  
**Status**: ✅ All Issues Resolved  
**Build**: Passing
