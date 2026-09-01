# Authentication System

## Overview

HookedIn implements a comprehensive authentication system supporting email/password authentication, OAuth (LinkedIn and GitHub), email verification, and password reset functionality.

---

## Authentication Methods

### 1. Email/Password Authentication

**Signup Flow:**
1. User provides email, password, and name
2. Password hashed with bcrypt (10 rounds)
3. Verification email sent with secure token
4. Account created with `email_verified: false`
5. User must verify email to access features

**Login Flow:**
1. User provides email and password
2. Credentials validated with bcrypt
3. Email verification checked
4. JWT token generated (7-day expiry)
5. Token stored in HTTP-only cookie

**Security Features:**
- Bcrypt password hashing (cost factor: 10)
- Rate limiting: 5 login attempts per 15 minutes
- Email verification required before access
- Secure JWT tokens with 7-day expiry

---

### 2. OAuth Authentication

#### LinkedIn OAuth

**Authorization URL:**
```
https://www.linkedin.com/oauth/v2/authorization
```

**Scopes:**
- `openid` - OpenID Connect
- `profile` - Basic profile information
- `email` - Email address
- `w_member_social` - Post on behalf of user

**Flow:**
1. User clicks "Sign in with LinkedIn"
2. Redirect to LinkedIn authorization
3. User grants permissions
4. LinkedIn redirects back with auth code
5. Exchange code for access token
6. Fetch user profile
7. Create or link account
8. Store access/refresh tokens (encrypted)

**Account Linking:**
- If email already exists → Link OAuth to existing account
- If new user → Create new account with email verified

#### GitHub OAuth

**Authorization URL:**
```
https://github.com/login/oauth/authorize
```

**Scopes:**
- `user:email` - Access email addresses

**Flow:**
Same as LinkedIn OAuth flow above

**Email Handling:**
- Primary email used for account matching
- If primary email private → Uses backup email
- Graceful fallback if no public email available

---

### 3. Email Verification

**Verification Flow:**
1. User signs up with email/password
2. Secure token generated (crypto.randomBytes)
3. Token hashed with SHA-256 before storage
4. Email sent with verification link
5. User clicks link: `/verify-email?token=...`
6. Token validated and expiry checked (24 hours)
7. Account marked as verified
8. Token cleared from database

**Resend Verification:**
- Rate limited: 3 resends per hour
- New token generated each time
- Previous tokens invalidated

**Security:**
- Tokens stored as SHA-256 hashes (not plaintext)
- 24-hour expiry
- Single-use tokens (cleared after verification)
- Rate limiting prevents abuse

---

### 4. Password Reset

**Reset Flow:**
1. User enters email on forgot password page
2. If email exists → Generate secure token
3. Token hashed with SHA-256
4. Email sent with reset link
5. User clicks link: `/reset-password?token=...`
6. Token validated and expiry checked (1 hour)
7. User sets new password
8. Password hashed and updated
9. Token cleared from database

**Security Features:**
- Rate limiting: 3 reset requests per hour
- Tokens expire in 1 hour
- Single-use tokens
- No email enumeration (always returns success)
- Strong password validation

---

## Database Schema

### Users Table (Authentication Fields)

```prisma
model users {
  id                        String    @id
  email                     String    @unique
  password                  String?   // Null for OAuth-only users
  name                      String?
  
  // Email verification
  email_verified            Boolean   @default(false)
  verification_token        String?   @unique
  verification_token_expiry DateTime?
  
  // Password reset
  reset_token               String?   @unique
  reset_token_expiry        DateTime?
  
  // OAuth
  github_id                 String?   @unique
  linkedin_id               String?   @unique
  linkedin_access_token     String?
  linkedin_refresh_token    String?
  linkedin_token_expiry     DateTime?
  
  // Session
  last_login_at             DateTime?
  created_at                DateTime  @default(now())
  updated_at                DateTime  @updatedAt
  
  @@index([email])
}
```

---

## API Endpoints

### Authentication Routes

#### `POST /api/auth/signup`
**Request:**
```json
{
  "email": "user@example.com",
  "password": "securePassword123",
  "name": "John Doe",
  "referralCode": "JOHN4K2L" // Optional
}
```

**Response:**
```json
{
  "message": "Account created! Check your email to verify your account."
}
```

**Rate Limit:** 5 signups per hour per IP

---

#### `POST /api/auth/login`
**Request:**
```json
{
  "email": "user@example.com",
  "password": "securePassword123"
}
```

**Response:**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "user-id",
    "email": "user@example.com",
    "name": "John Doe",
    "role": "user"
  }
}
```

**Rate Limit:** 5 login attempts per 15 minutes per IP

---

#### `POST /api/auth/verify-email`
**Request:**
```json
{
  "token": "abc123..."
}
```

**Response:**
```json
{
  "message": "Email verified successfully!"
}
```

**Rate Limit:** 10 attempts per hour per IP

---

#### `POST /api/auth/resend-verification`
**Request:**
```json
{
  "email": "user@example.com"
}
```

**Response:**
```json
{
  "message": "Verification email sent!"
}
```

**Rate Limit:** 3 resends per hour per email

---

#### `POST /api/auth/forgot-password`
**Request:**
```json
{
  "email": "user@example.com"
}
```

**Response:**
```json
{
  "message": "If an account exists, a reset link has been sent."
}
```

**Rate Limit:** 3 requests per hour per IP

---

#### `POST /api/auth/reset-password`
**Request:**
```json
{
  "token": "xyz789...",
  "newPassword": "newSecurePassword123"
}
```

**Response:**
```json
{
  "message": "Password reset successfully! Please log in."
}
```

**Rate Limit:** 5 attempts per 15 minutes per IP

---

#### `GET /api/auth/linkedin`
**Query Params:** `?ref=REFERRAL_CODE` (optional)

**Action:** Redirects to LinkedIn OAuth authorization

---

#### `GET /api/auth/linkedin/callback`
**Query Params:** `?code=AUTH_CODE&state=STATE`

**Action:** Exchanges code for tokens, creates/links account, redirects to onboarding or dashboard

---

#### `GET /api/auth/github`
**Query Params:** `?ref=REFERRAL_CODE` (optional)

**Action:** Redirects to GitHub OAuth authorization

---

#### `GET /api/auth/github/callback`
**Query Params:** `?code=AUTH_CODE&state=STATE`

**Action:** Exchanges code for tokens, creates/links account, redirects to onboarding or dashboard

---

## JWT Token Structure

### Token Payload
```typescript
{
  userId: string;     // User's ID
  iat: number;        // Issued at (timestamp)
  exp: number;        // Expires at (timestamp - 7 days from iat)
}
```

### Token Storage
- Stored in HTTP-only cookie (more secure than localStorage)
- Cookie name: `token`
- Expires: 7 days
- Secure flag: true (HTTPS only in production)
- SameSite: Lax

### Token Verification
```typescript
import { verifyToken } from '@/lib/auth';

const token = req.cookies.token || req.headers.authorization?.split(' ')[1];
const payload = verifyToken(token);

if (!payload) {
  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
}

const userId = payload.userId;
```

---

## Security Best Practices

### Password Security
- **Hashing:** Bcrypt with cost factor 10
- **Minimum length:** 8 characters
- **Validation:** Enforced on client and server
- **Never logged:** Passwords excluded from all logs

### Token Security
- **Verification tokens:** SHA-256 hashed before storage
- **Reset tokens:** SHA-256 hashed before storage
- **Access tokens (OAuth):** Encrypted with AES-256 before storage
- **JWT secret:** Strong random value in environment variable

### Rate Limiting
All authentication endpoints are rate-limited:
- **Signup:** 5 per hour per IP
- **Login:** 5 per 15 minutes per IP
- **Email verification:** 10 per hour per IP
- **Resend verification:** 3 per hour per email
- **Forgot password:** 3 per hour per IP
- **Reset password:** 5 per 15 minutes per IP

### OAuth Security
- **State parameter:** Prevents CSRF attacks
- **PKCE:** Not yet implemented (planned)
- **Token refresh:** Automatic refresh before expiry
- **Scope validation:** Only request necessary permissions

---

## Email Templates

### Verification Email
```
Subject: Verify your HookedIn account

Hi [Name],

Welcome to HookedIn! Please verify your email address by clicking the link below:

[Verify Email Button]

This link expires in 24 hours.

If you didn't create this account, you can safely ignore this email.

Best regards,
The HookedIn Team
```

### Password Reset Email
```
Subject: Reset your HookedIn password

Hi [Name],

We received a request to reset your password. Click the link below to set a new password:

[Reset Password Button]

This link expires in 1 hour.

If you didn't request this, you can safely ignore this email.

Best regards,
The HookedIn Team
```

### Welcome Email (After Verification)
```
Subject: Welcome to HookedIn!

Hi [Name],

Your account is now verified! Here's what you can do next:

1. Complete your onboarding
2. Connect your LinkedIn account
3. Create your first post

[Get Started Button]

Best regards,
The HookedIn Team
```

---

## Error Handling

### Common Error Codes

| Code | Message | Reason |
|------|---------|--------|
| 400 | Invalid email or password | Validation failed |
| 401 | Unauthorized | Invalid or expired token |
| 403 | Email not verified | User must verify email first |
| 404 | User not found | Email doesn't exist |
| 409 | Email already exists | Signup with existing email |
| 429 | Too many requests | Rate limit exceeded |
| 500 | Internal server error | Server-side issue |

### Error Response Format
```json
{
  "error": "Error message here",
  "code": "ERROR_CODE"
}
```

---

## Frontend Pages

### Authentication Pages

1. **`/signup`** - Create new account (email/password or OAuth)
2. **`/login`** - Sign in to existing account
3. **`/verify-email`** - Email verification page
4. **`/forgot-password`** - Request password reset
5. **`/reset-password`** - Set new password with token
6. **`/onboarding`** - First-time user onboarding (after signup/OAuth)
7. **`/connect-linkedin`** - Connect LinkedIn account (for existing users)

---

## Utility Functions

### `lib/auth.ts`

```typescript
// Hash password
export async function hashPassword(password: string): Promise<string>

// Verify password against hash
export async function verifyPassword(password: string, hash: string): Promise<boolean>

// Generate JWT token
export function generateToken(userId: string): string

// Verify and decode JWT token
export function verifyToken(token: string): { userId: string } | null
```

### `lib/verification.ts`

```typescript
// Generate verification token
export function generateVerificationToken(): string

// Generate reset token
export function generateResetToken(): string

// Hash token with SHA-256
export function hashToken(token: string): string
```

---

## Testing

### Manual Testing Checklist

**Email/Password Flow:**
- [ ] Signup creates account and sends verification email
- [ ] Login fails for unverified accounts
- [ ] Email verification works and enables login
- [ ] Password reset email sent
- [ ] Password reset works with valid token
- [ ] Expired tokens rejected

**OAuth Flow:**
- [ ] LinkedIn signup creates new account
- [ ] LinkedIn login works for existing account
- [ ] LinkedIn account links to existing email/password account
- [ ] GitHub signup creates new account
- [ ] GitHub login works for existing account

**Security:**
- [ ] Rate limiting prevents brute force
- [ ] Tokens expire correctly
- [ ] Passwords never exposed in responses or logs
- [ ] OAuth tokens stored encrypted

---

## Configuration

### Environment Variables

```bash
# JWT Secret (32+ character random string)
JWT_SECRET=your-super-secret-jwt-key-here

# OAuth Credentials
LINKEDIN_CLIENT_ID=your-linkedin-client-id
LINKEDIN_CLIENT_SECRET=your-linkedin-client-secret
LINKEDIN_REDIRECT_URI=http://localhost:3000/api/auth/linkedin/callback

GITHUB_CLIENT_ID=your-github-client-id
GITHUB_CLIENT_SECRET=your-github-client-secret
GITHUB_REDIRECT_URI=http://localhost:3000/api/auth/github/callback

# Email Service (Resend)
RESEND_API_KEY=your-resend-api-key
FROM_EMAIL=noreply@hookedin.com

# Frontend URL (for email links)
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## Common Issues & Solutions

### Issue: Email verification email not received
**Solution:** 
- Check spam folder
- Verify RESEND_API_KEY is valid
- Check email service logs
- Resend verification email

### Issue: OAuth redirect loops
**Solution:**
- Verify redirect URIs match exactly in OAuth app settings
- Check state parameter handling
- Clear cookies and retry

### Issue: "Email already exists" on OAuth login
**Solution:**
- System automatically links OAuth to existing account
- User should use OAuth to log in from now on
- Password login still works if password was set

### Issue: Rate limit errors
**Solution:**
- Wait for rate limit window to expire
- Implement exponential backoff on client
- Contact support if legitimate use case

---

## Future Enhancements

- [ ] **Two-factor authentication (2FA)** - SMS or authenticator app
- [ ] **Social login expansion** - Twitter, Google, Microsoft
- [ ] **Passwordless authentication** - Magic links
- [ ] **Session management** - View active sessions, logout everywhere
- [ ] **PKCE for OAuth** - Enhanced security
- [ ] **Biometric auth** - WebAuthn/FIDO2 support
- [ ] **Account recovery** - Backup codes

---

**Last Updated:** January 2025  
**Status:** ✅ Production  
**Version:** 1.0
