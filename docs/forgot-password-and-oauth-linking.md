# Forgot Password & OAuth Account Linking

## Overview

HookedIn now supports secure password reset functionality and automatic OAuth account linking. Users can reset their passwords via email, and OAuth logins (LinkedIn/GitHub) automatically link to existing email/password accounts.

## Features

### 1. Forgot Password Flow

#### Security Features
- **Secure Token Generation**: Uses crypto.randomBytes(32) for unpredictable tokens
- **Token Hashing**: Tokens are hashed with SHA-256 before storage (never stored in plain text)
- **Time-Limited**: Reset tokens expire after 1 hour
- **Rate Limiting**: 3 password reset requests per hour per IP
- **Email Enumeration Prevention**: Always returns success message regardless of email existence
- **Single-Use Tokens**: Tokens are cleared after successful password reset

#### User Flow
1. User clicks "Forgot password?" on login page
2. User enters email address at `/forgot-password`
3. System generates secure token and sends email (if account exists)
4. User clicks link in email (format: `/reset-password?token=...`)
5. User enters new password (minimum 8 characters)
6. Password is reset and user is redirected to login

#### API Endpoints

**POST /api/auth/forgot-password**
```typescript
Request:
{
  "email": "user@example.com"
}

Response (always success to prevent enumeration):
{
  "success": true,
  "message": "If an account exists with this email, you will receive a password reset link."
}
```

**POST /api/auth/reset-password**
```typescript
Request:
{
  "token": "abc123...",
  "password": "newpassword123"
}

Response:
{
  "success": true,
  "message": "Password reset successfully. You can now login with your new password."
}

Error Response:
{
  "error": "Invalid or expired reset token"
}
```

#### Database Schema
```prisma
model User {
  // ... existing fields
  resetToken       String?   // SHA-256 hash of reset token
  resetTokenExpiry DateTime? // Token expiration time
}
```

#### Email Template
The password reset email includes:
- Personalized greeting with user's name
- Clear call-to-action button
- Reset link with token
- Expiration notice (1 hour)
- Security notice about ignoring if not requested
- Support contact information

### 2. OAuth Account Linking

#### How It Works
When a user logs in with OAuth (LinkedIn or GitHub), the system:
1. Checks if an account exists with that email
2. If account exists with password but no OAuth ID → **Links accounts**
3. If account exists with OAuth ID → **Updates tokens**
4. If no account exists → **Creates new account**

#### Account Linking Scenarios

**Scenario 1: Email/Password Account + LinkedIn Login**
```
1. User signs up with email/password
2. User later clicks "Login with LinkedIn"
3. LinkedIn provides same email address
4. System links LinkedIn to existing account
5. User can now login with either method
6. Activity logged: "linkedin_account_linked"
```

**Scenario 2: Email/Password Account + GitHub Login**
```
1. User signs up with email/password
2. User later clicks "Login with GitHub"
3. GitHub provides same email address
4. System links GitHub to existing account
5. User can now login with either method
6. Activity logged: "github_account_linked"
```

**Scenario 3: OAuth-Only Account**
```
1. User signs up with LinkedIn/GitHub
2. No password is set (password field is null)
3. User cannot use forgot password (OAuth-only)
4. User must login via OAuth provider
```

#### Security Considerations
- Email verification is automatic for OAuth (provider already verified)
- Existing passwords are preserved when linking OAuth
- OAuth tokens are encrypted in database
- Account linking is logged in activity_logs for audit trail
- Users cannot reset password for OAuth-only accounts

#### Implementation Details

**LinkedIn Callback (`app/api/auth/linkedin/callback/route.ts`)**
```typescript
// Check if user exists with email but no LinkedIn ID
if (!user.linkedinId && user.password) {
  accountLinked = true;
}

// Update user with LinkedIn info
user = await prisma.user.update({
  where: { id: user.id },
  data: {
    linkedinId: linkedinUser.sub,
    linkedinAccessToken: tokenData.access_token,
    linkedinRefreshToken: tokenData.refresh_token,
    linkedinTokenExpiry: tokenExpiry,
    emailVerified: true,
    // ... other fields
  },
});

// Log account linking
if (accountLinked) {
  await prisma.activityLog.create({
    data: {
      userId: user.id,
      action: 'linkedin_account_linked',
      metadata: JSON.stringify({ 
        email: user.email,
        linkedinId: linkedinUser.sub 
      }),
    },
  });
}
```

**GitHub Callback (`app/api/auth/github/callback/route.ts`)**
```typescript
// Check if user exists with email but no GitHub ID
if (!user.githubId && user.password) {
  accountLinked = true;
}

// Update user with GitHub info
user = await prisma.user.update({
  where: { id: user.id },
  data: {
    githubId: String(githubUser.id),
    emailVerified: true,
    // ... other fields
  },
});

// Log account linking
if (accountLinked) {
  await prisma.activityLog.create({
    data: {
      userId: user.id,
      action: 'github_account_linked',
      metadata: JSON.stringify({
        email: user.email,
        githubId: String(githubUser.id),
      }),
    },
  });
}
```

## Frontend Pages

### /forgot-password
- Clean, user-friendly form
- Email input with validation
- Success state with instructions
- Link back to login
- Link to signup

### /reset-password
- Token validation from URL parameter
- Password input with show/hide toggle
- Confirm password field
- Password strength requirements (8+ characters)
- Success state with auto-redirect to login
- Error handling for invalid/expired tokens

## Rate Limiting

### Password Reset Requests
- **Limit**: 3 requests per hour per IP
- **Purpose**: Prevent abuse and spam
- **Implementation**: Uses `lib/rate-limit.ts`

### Password Reset Completion
- **Limit**: 5 attempts per 15 minutes per IP
- **Purpose**: Prevent brute force attacks on tokens
- **Implementation**: Uses `lib/rate-limit.ts`

## Activity Logging

All password reset and account linking events are logged:

```typescript
// Password reset requested
{
  action: 'password_reset_requested',
  metadata: { email: 'user@example.com' }
}

// Password reset completed
{
  action: 'password_reset_completed',
  metadata: { email: 'user@example.com' }
}

// LinkedIn account linked
{
  action: 'linkedin_account_linked',
  metadata: { 
    email: 'user@example.com',
    linkedinId: 'abc123' 
  }
}

// GitHub account linked
{
  action: 'github_account_linked',
  metadata: { 
    email: 'user@example.com',
    githubId: '12345' 
  }
}
```

## Email Configuration

Password reset emails require Resend API configuration:

```env
FROM_EMAIL=noreply@yourdomain.com
RESEND_API_KEY=re_xxxxxxxxxxxxx
```

If Resend is not configured:
- Development: Logs email content to console
- Production: Returns success but doesn't send email

## Testing

### Test Forgot Password Flow
1. Go to `/login`
2. Click "Forgot password?"
3. Enter email address
4. Check email for reset link
5. Click link and set new password
6. Login with new password

### Test OAuth Account Linking
1. Sign up with email/password
2. Logout
3. Click "Login with LinkedIn" or "Login with GitHub"
4. Use same email address
5. Verify account is linked (check activity logs)
6. Test login with both methods

### Test Invalid Token
1. Request password reset
2. Wait 1 hour for token to expire
3. Try to use expired token
4. Verify error message is shown

## Security Best Practices

✅ **Implemented**
- Tokens are hashed before storage
- Tokens expire after 1 hour
- Rate limiting on requests
- Email enumeration prevention
- Single-use tokens
- Activity logging for audit trail
- OAuth email verification
- Secure password hashing (bcrypt)

⚠️ **Recommendations**
- Monitor activity logs for suspicious patterns
- Consider adding 2FA for high-value accounts
- Implement account lockout after multiple failed attempts
- Add email notifications for password changes
- Consider shorter token expiry for high-security environments

## Troubleshooting

### Password Reset Email Not Received
1. Check spam/junk folder
2. Verify Resend API key is configured
3. Check activity logs for "password_reset_requested"
4. Verify FROM_EMAIL is configured
5. Check Resend dashboard for delivery status

### OAuth Account Linking Not Working
1. Check if email addresses match exactly
2. Verify OAuth provider returns email
3. Check activity logs for linking events
4. Ensure user has password field (not OAuth-only)
5. Check console logs for detailed error messages

### Token Expired Error
- Tokens expire after 1 hour
- Request a new password reset link
- Check system time is synchronized

## Future Enhancements

- [ ] Add email notification when password is changed
- [ ] Add 2FA support
- [ ] Add account recovery via security questions
- [ ] Add password strength meter
- [ ] Add password history (prevent reuse)
- [ ] Add magic link login (passwordless)
- [ ] Add social account unlinking
- [ ] Add account deletion with confirmation

---

**Last Updated**: May 15, 2026
**Version**: 1.0
**Status**: ✅ Implemented and Tested
