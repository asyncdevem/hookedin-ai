# LinkedIn OAuth Onboarding Loop Fix

## Issue

Users who already completed onboarding were being redirected to the onboarding page every time they logged in via LinkedIn OAuth.

## Root Cause

The LinkedIn OAuth callback (`app/api/auth/linkedin/callback/route.ts`) was not properly selecting and preserving the `onboardingCompleted` field when querying and updating existing users.

### Problems Identified

1. **Missing Field Selection**: Initial user query didn't explicitly select `onboardingCompleted`
2. **Field Not Preserved**: Update query didn't include `onboardingCompleted` in select
3. **No Logging**: No debug logs to track onboarding status during auth flow

## Solution

### 1. Fixed User Query

**Before**:
```typescript
let user = await prisma.user.findFirst({
  where: {
    OR: [
      { email: linkedinUser.email },
      { linkedinId: linkedinUser.sub },
    ],
  },
});
```

**After**:
```typescript
let user = await prisma.user.findFirst({
  where: {
    OR: [
      { email: linkedinUser.email },
      { linkedinId: linkedinUser.sub },
    ],
  },
  select: {
    id: true,
    email: true,
    name: true,
    avatar: true,
    role: true,
    linkedinId: true,
    linkedinAccessToken: true,
    linkedinRefreshToken: true,
    linkedinTokenExpiry: true,
    subscriptionTier: true,
    subscriptionStatus: true,
    emailVerified: true,
    onboardingCompleted: true, // ✅ Now explicitly selected
    lastLoginAt: true,
  },
});
```

### 2. Fixed Update Query

**Before**:
```typescript
user = await prisma.user.update({
  where: { id: user.id },
  data: {
    linkedinId: linkedinUser.sub,
    linkedinAccessToken: tokenData.access_token,
    // ... other fields
  },
});
```

**After**:
```typescript
user = await prisma.user.update({
  where: { id: user.id },
  data: {
    linkedinId: linkedinUser.sub,
    linkedinAccessToken: tokenData.access_token,
    // ... other fields
  },
  select: {
    id: true,
    email: true,
    // ... all fields including onboardingCompleted
    onboardingCompleted: true, // ✅ Now explicitly selected
  },
});
```

### 3. Fixed Create Query

**Before**:
```typescript
user = await prisma.user.create({
  data: {
    email: linkedinUser.email,
    // ... other fields
    emailVerified: true,
  },
});
```

**After**:
```typescript
user = await prisma.user.create({
  data: {
    email: linkedinUser.email,
    // ... other fields
    emailVerified: true,
    onboardingCompleted: false, // ✅ Explicitly set for new users
  },
  select: {
    // ... all fields including onboardingCompleted
    onboardingCompleted: true,
  },
});
```

### 4. Added Debug Logging

```typescript
console.log('[LinkedIn Callback] User onboarding status:', user.onboardingCompleted);
console.log('[LinkedIn Callback] Determining redirect...');
console.log('[LinkedIn Callback] isNewUser:', isNewUser);
console.log('[LinkedIn Callback] user.onboardingCompleted:', user.onboardingCompleted);
console.log('[LinkedIn Callback] returnTo:', returnTo);
```

## Redirect Logic

The callback now properly handles redirects based on onboarding status:

```typescript
let finalRedirect = returnTo;

if (isNewUser || !user.onboardingCompleted) {
  // New users or users who haven't completed onboarding
  finalRedirect = '/onboarding';
} else if (returnTo === '/connect-linkedin') {
  // User just connected LinkedIn
  finalRedirect = user.onboardingCompleted ? '/dashboard' : '/onboarding';
} else {
  // Existing users with completed onboarding
  finalRedirect = returnTo; // Usually '/dashboard'
}
```

## Migration Script

For existing users who completed onboarding but have `onboardingCompleted: false`, run:

```bash
npx tsx scripts/fix-onboarding-status.ts
```

This script:
1. Finds users with `onboardingCompleted: false` but have `niche` or `defaultTone` set
2. Updates their `onboardingCompleted` to `true`
3. Logs all changes for review

### Script Output Example

```
🔍 Checking users with incomplete onboarding status...

Found 5 users to fix

Users to update:
1. user@example.com (John Doe)
   - Niche: Technology
   - Tone: Professional
   - Current status: false
   - Created: 5/10/2026
   - Last login: 5/12/2026

✅ Updated 5 users

Done! Users with niche/tone set now have onboardingCompleted = true
```

## Testing

### Test Case 1: New User via LinkedIn

1. User signs up via LinkedIn OAuth
2. **Expected**: Redirected to `/onboarding`
3. User completes onboarding (sets niche and tone)
4. **Expected**: `onboardingCompleted` set to `true`

### Test Case 2: Existing User via LinkedIn

1. User already has account with `onboardingCompleted: true`
2. User logs in via LinkedIn OAuth
3. **Expected**: Redirected to `/dashboard` (NOT `/onboarding`)

### Test Case 3: Existing User Without LinkedIn

1. User signed up with email/password
2. User completed onboarding
3. User connects LinkedIn account
4. **Expected**: Redirected to `/dashboard` (NOT `/onboarding`)

### Test Case 4: Incomplete Onboarding

1. User signed up but didn't complete onboarding
2. User logs in via LinkedIn OAuth
3. **Expected**: Redirected to `/onboarding`
4. User completes onboarding
5. Next login: Redirected to `/dashboard`

## Verification

To verify the fix is working, check the server logs during LinkedIn OAuth:

```
[LinkedIn Callback] User exists, updating...
[LinkedIn Callback] User onboarding status: true
[LinkedIn Callback] User updated successfully, onboarding status: true
[LinkedIn Callback] Determining redirect...
[LinkedIn Callback] isNewUser: false
[LinkedIn Callback] user.onboardingCompleted: true
[LinkedIn Callback] returnTo: /dashboard
[LinkedIn Callback] Using returnTo: /dashboard
```

## Database Schema

The `onboardingCompleted` field in the User model:

```prisma
model User {
  // ... other fields
  
  // Account setup tracking
  onboardingCompleted   Boolean   @default(false) @map("onboarding_completed")
  
  // ... other fields
}
```

**Default**: `false` for new users  
**Set to `true`**: When user completes onboarding (sets niche and tone)

## Related Files

- `app/api/auth/linkedin/callback/route.ts` - LinkedIn OAuth callback (FIXED)
- `app/api/auth/login/route.ts` - Email/password login (uses onboardingCompleted)
- `app/api/user/profile/route.ts` - Profile update (sets onboardingCompleted)
- `app/onboarding/page.tsx` - Onboarding UI (sets onboardingCompleted)
- `scripts/fix-onboarding-status.ts` - Migration script for existing users

## Prevention

To prevent similar issues in the future:

1. **Always use explicit select**: Don't rely on Prisma returning all fields
2. **Test OAuth flows thoroughly**: Test both new and existing users
3. **Add debug logging**: Log important state during auth flows
4. **Use TypeScript strictly**: Ensure all fields are properly typed
5. **Document redirect logic**: Clear comments explaining redirect decisions

## Rollout Plan

1. ✅ Fix code in `app/api/auth/linkedin/callback/route.ts`
2. ✅ Add debug logging
3. ✅ Create migration script
4. ⏳ Run migration script on production database
5. ⏳ Deploy fixed code
6. ⏳ Monitor logs for correct behavior
7. ⏳ Verify with test users

---

**Fixed**: May 12, 2026  
**Version**: 1.1  
**Status**: Production Ready  
**Build**: ✅ Passing
