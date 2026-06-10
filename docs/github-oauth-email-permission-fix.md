# GitHub OAuth Email Permission Fix

## Issue Summary

**Error**: `TypeError: b.find is not a function`
**Root Cause**: GitHub OAuth app doesn't have permission to access user emails, or user denied email scope
**Status**: ✅ FIXED

---

## Problem Details

### Error Log Analysis
```
[GitHub Callback] User response status: 200
[GitHub Callback] GitHub user data: {
  hasId: true,
  hasEmail: false,  ← No email in user profile
  hasName: true,
  hasLogin: true,
  error: undefined
}
[GitHub Callback] Fetching user emails...
[GitHub Callback] Emails response status: 403  ← Permission denied
[GitHub Callback] Emails data: { count: 0, hasPrimary: false }
[error] TypeError: b.find is not a function  ← emails is not an array
```

### Root Causes
1. **GitHub user profile doesn't include email** - Some users have private emails
2. **Emails API returns 403** - Either:
   - User denied `user:email` scope during OAuth
   - GitHub OAuth app doesn't have email permission configured
   - User's GitHub account has no verified email

---

## Solution Implemented

### Code Changes

**File**: `app/api/auth/github/callback/route.ts`

#### Before (Broken)
```typescript
const emails = await emailsResponse.json();
const primaryEmail = emails.find((e: any) => e.primary)?.email || githubUser.email;
// ❌ Crashes if emails is not an array
```

#### After (Fixed)
```typescript
let emails: any[] = [];
let primaryEmail: string | null = null;

// Check if we got a successful response
if (emailsResponse.ok) {
  const emailsData = await emailsResponse.json();
  
  // Ensure emails is an array
  if (Array.isArray(emailsData)) {
    emails = emailsData;
    primaryEmail = emails.find((e: any) => e.primary)?.email || null;
  } else {
    console.log('[GitHub Callback] Emails response is not an array');
  }
} else {
  console.log('[GitHub Callback] Failed to fetch emails - status:', emailsResponse.status);
  console.log('[GitHub Callback] This usually means the user:email scope is not granted');
}

// Fallback to githubUser.email if available
if (!primaryEmail && githubUser.email) {
  primaryEmail = githubUser.email;
}

if (!primaryEmail) {
  console.log('[GitHub Callback] No email found - user needs to grant email permission');
  return NextResponse.redirect(new URL('/login?error=no_email', baseUrl));
}
```

### Error Message Improvement

**File**: `app/login/page.tsx`

#### Before
```typescript
'no_email': 'No email found in your account'
```

#### After
```typescript
'no_email': 'No email found in your GitHub account. Please make sure your GitHub account has a verified email address and that you grant email access permission.'
```

---

## How GitHub OAuth Email Access Works

### OAuth Scopes
The app requests `user:email` scope:
```typescript
// app/api/auth/github/route.ts
const githubAuthUrl = `https://github.com/login/oauth/authorize?client_id=${GITHUB_CLIENT_ID}&redirect_uri=${encodeURIComponent(GITHUB_REDIRECT_URI)}&scope=user:email&state=${state}`;
```

### Email Access Scenarios

#### Scenario 1: Public Email ✅
- User has public email in GitHub profile
- `githubUser.email` is populated
- No need to call emails API
- **Works perfectly**

#### Scenario 2: Private Email + Permission Granted ✅
- User has private email
- User grants `user:email` scope
- Emails API returns 200 with email list
- **Works perfectly**

#### Scenario 3: Private Email + Permission Denied ❌
- User has private email
- User denies `user:email` scope
- Emails API returns 403
- `githubUser.email` is null
- **Shows error: "No email found"**

#### Scenario 4: No Verified Email ❌
- User has no verified email on GitHub
- Both `githubUser.email` and emails API return nothing
- **Shows error: "No email found"**

---

## User Instructions

### For Users Getting "No Email Found" Error

1. **Check GitHub Email Settings**
   - Go to https://github.com/settings/emails
   - Ensure you have at least one verified email
   - Optionally make an email public

2. **Grant Email Permission**
   - When logging in with GitHub, make sure to grant email access
   - If you previously denied it, revoke the app and try again:
     - Go to https://github.com/settings/applications
     - Find "HookedIn" in Authorized OAuth Apps
     - Click "Revoke" to reset permissions
     - Try logging in again and grant email access

3. **Alternative: Use Email/Password Login**
   - Sign up with email and password instead
   - You can link GitHub later if needed

---

## Testing

### Test Cases

#### Test 1: Public Email ✅
```
1. User has public email on GitHub
2. Login with GitHub
3. Should succeed without issues
```

#### Test 2: Private Email + Permission Granted ✅
```
1. User has private email on GitHub
2. Login with GitHub
3. Grant email permission when prompted
4. Should succeed
```

#### Test 3: Private Email + Permission Denied ✅
```
1. User has private email on GitHub
2. Login with GitHub
3. Deny email permission
4. Should show clear error message
5. User can try again and grant permission
```

#### Test 4: No Verified Email ✅
```
1. User has no verified email on GitHub
2. Login with GitHub
3. Should show error asking to verify email
4. User adds verified email on GitHub
5. Try again and should succeed
```

---

## GitHub OAuth App Configuration

### Required Settings

**OAuth App Settings** (https://github.com/settings/developers)
- **Application name**: HookedIn
- **Homepage URL**: https://hookedinai.zeppelinlabs.digital
- **Authorization callback URL**: https://hookedinai.zeppelinlabs.digital/api/auth/github/callback
- **Enable Device Flow**: No (not needed)

### Required Scopes
- `user:email` - Access user email addresses (read-only)

### Optional Scopes (Future)
- `read:user` - Read user profile data
- `user:follow` - Follow/unfollow users

---

## Monitoring & Debugging

### Key Log Messages

**Success Flow**
```
[GitHub Callback] Starting - code: true state: true
[GitHub Callback] Token response status: 200
[GitHub Callback] User response status: 200
[GitHub Callback] Emails response status: 200
[GitHub Callback] Emails data: { count: 2, hasPrimary: true }
[GitHub Callback] Final primary email: true
[GitHub Callback] User exists, updating...
```

**Email Permission Denied**
```
[GitHub Callback] Starting - code: true state: true
[GitHub Callback] Token response status: 200
[GitHub Callback] User response status: 200
[GitHub Callback] Emails response status: 403
[GitHub Callback] Failed to fetch emails - status: 403
[GitHub Callback] This usually means the user:email scope is not granted
[GitHub Callback] Final primary email: false
[GitHub Callback] No email found - user needs to grant email permission
```

### Production Monitoring

Check Vercel logs for:
- `[GitHub Callback] Emails response status: 403` - Permission denied
- `[GitHub Callback] No email found` - User has no email
- `[GitHub Callback] Emails response is not an array` - Unexpected API response

---

## Related Files

### Backend
- `app/api/auth/github/route.ts` - OAuth initialization with scopes
- `app/api/auth/github/callback/route.ts` - OAuth callback with email handling

### Frontend
- `app/login/page.tsx` - Login page with error messages

### Documentation
- `docs/forgot-password-and-oauth-linking.md` - OAuth account linking guide
- `docs/github-oauth-email-permission-fix.md` - This file

---

## Future Improvements

### Short Term
- [ ] Add retry button on error page
- [ ] Add link to GitHub email settings in error message
- [ ] Show different error for "no verified email" vs "permission denied"

### Long Term
- [ ] Support GitHub login without email (use username)
- [ ] Add email collection step after OAuth if no email found
- [ ] Add GitHub email verification webhook
- [ ] Support multiple OAuth providers per account

---

## FAQ

**Q: Why does GitHub OAuth sometimes fail with "no email"?**
A: GitHub users can make their email private, and they can deny the email permission during OAuth. Our app requires email for account creation.

**Q: Can users login without granting email permission?**
A: No, email is required for account creation and identification. Users must grant email permission or use email/password signup.

**Q: What if a user changes their GitHub email?**
A: The OAuth flow will update their email in our database on next login.

**Q: Can users have multiple GitHub accounts linked?**
A: No, each GitHub account can only be linked to one HookedIn account. The linking is based on email address.

**Q: What happens if user revokes OAuth access?**
A: They can still login with email/password if they set one up. They can re-authorize GitHub anytime.

---

**Last Updated**: May 15, 2026
**Status**: ✅ FIXED
**Deployed**: Pending
