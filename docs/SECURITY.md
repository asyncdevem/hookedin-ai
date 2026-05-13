# HookedIn Security Practices

## Overview

This document outlines the security practices implemented in HookedIn, including authentication, authorization, data protection, and API security.

## Table of Contents

- [Authentication & Authorization](#authentication--authorization)
- [Password Security](#password-security)
- [API Key Encryption](#api-key-encryption)
- [Rate Limiting](#rate-limiting)
- [Input Validation](#input-validation)
- [CORS & Security Headers](#cors--security-headers)
- [Environment Variables](#environment-variables)
- [Database Security](#database-security)
- [Security Checklist](#security-checklist)
- [Incident Response](#incident-response)

---

## Authentication & Authorization

### JWT-Based Authentication

HookedIn uses JSON Web Tokens (JWT) for stateless authentication:

```typescript
// Token Generation
const token = generateToken(userId); // Expires in 7 days

// Token Verification
const decoded = verifyToken(token); // Returns { userId, iat, exp }
```

**Security Measures:**
- ✅ Tokens expire after 7 days
- ✅ Tokens include only userId (no sensitive data)
- ✅ Tokens verified on every API request
- ⚠️ Tokens stored in localStorage (vulnerable to XSS)

**Best Practices:**
- Always use HTTPS in production
- Set strong `JWT_SECRET` environment variable (min 32 characters)
- Never commit `.env` files to version control

### Role-Based Access Control (RBAC)

```typescript
enum UserRole {
  USER = 'user',
  ADMIN = 'admin'
}
```

**Access Levels:**
| Role | Permissions |
|------|-------------|
| `user` | Create posts, schedule, manage profile |
| `admin` | All user permissions + user management, pricing, payments |

### OAuth Integration

Supported providers: GitHub, LinkedIn

**Security Features:**
- ✅ State parameter prevents CSRF attacks
- ✅ Tokens exchanged server-side (no client secret exposure)
- ✅ Scope-limited permissions (only request necessary permissions)

---

## Password Security

### Hashing

```typescript
import { hashPassword, comparePassword } from '@/lib/auth';

// Hash password with bcrypt (10 rounds)
const hashedPassword = await hashPassword(password);

// Verify password
const isValid = await comparePassword(password, hashedPassword);
```

**Specifications:**
- Algorithm: bcrypt (via bcryptjs)
- Cost Factor: 10 rounds (~100ms hashing time)
- Salt: Automatically generated per password

### Password Requirements

- Minimum 8 characters
- Enforced via Zod validation:

```typescript
const passwordSchema = z.string().min(8);
```

---

## API Key Encryption

User API keys (e.g., Gemini) are encrypted at rest:

```typescript
import { encrypt, decrypt } from '@/lib/encryption';

// Encrypt before storing
const encrypted = encrypt(apiKey);

// Decrypt when using
const decrypted = decrypt(encrypted);
```

**Specifications:**
- Algorithm: AES-256-GCM (authenticated encryption)
- Key: `ENCRYPTION_KEY` environment variable (must be 32 characters)
- IV: Random 16 bytes per encryption
- Output Format: `iv:authTag:encrypted` (base64)

**Important:** Never lose your `ENCRYPTION_KEY` - encrypted data cannot be recovered without it.

---

## Rate Limiting

Rate limiting is implemented to prevent abuse and brute force attacks.

### Configuration

```typescript
// lib/rate-limit.ts
export const RATE_LIMITS = {
  // Authentication endpoints
  login: { points: 5, duration: 900 },      // 5 attempts per 15 min
  signup: { points: 3, duration: 3600 },    // 3 accounts per hour
  verification: { points: 3, duration: 3600 }, // 3 emails per hour
  
  // API endpoints
  generate: { points: 10, duration: 60 },   // 10 generations per minute
  schedule: { points: 20, duration: 60 },   // 20 schedule ops per minute
  
  // General API
  api: { points: 100, duration: 60 },       // 100 requests per minute
};
```

### Protected Endpoints

| Endpoint | Limit | Window |
|----------|-------|--------|
| POST `/api/auth/login` | 5 | 15 minutes |
| POST `/api/auth/signup` | 3 | 1 hour |
| POST `/api/auth/resend-verification` | 3 | 1 hour |
| POST `/api/generate` | 10 | 1 minute |
| POST `/api/schedule/*` | 20 | 1 minute |
| All other API | 100 | 1 minute |

### Response Headers

When rate limited, the API returns:

```http
HTTP/1.1 429 Too Many Requests
Retry-After: 3600
X-RateLimit-Limit: 5
X-RateLimit-Remaining: 0
X-RateLimit-Reset: 1704067200

{
  "error": "Too many requests",
  "retryAfter": 3600
}
```

---

## Input Validation

All inputs are validated using Zod schemas:

### Example: Signup Validation

```typescript
const signupSchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  name: z.string().min(2).max(100).optional(),
});

// Usage
const result = signupSchema.safeParse(body);
if (!result.success) {
  return NextResponse.json(
    { error: result.error.errors[0].message },
    { status: 400 }
  );
}
```

### SQL Injection Prevention

- ✅ Uses Prisma ORM (parameterized queries)
- ✅ Never use raw SQL with user input
- ✅ All queries are automatically sanitized

### XSS Prevention

- ✅ React escapes content by default
- ✅ User-generated content is not rendered as HTML
- ⚠️ Be careful with `dangerouslySetInnerHTML`

---

## CORS & Security Headers

### CORS Configuration

```typescript
// middleware.ts
const corsHeaders = {
  'Access-Control-Allow-Origin': process.env.ALLOWED_ORIGIN || '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};
```

### Security Headers

Implemented in `next.config.ts`:

```typescript
async headers() {
  return [
    {
      source: '/:path*',
      headers: [
        {
          key: 'X-DNS-Prefetch-Control',
          value: 'on'
        },
        {
          key: 'Strict-Transport-Security',
          value: 'max-age=63072000; includeSubDomains; preload'
        },
        {
          key: 'X-Frame-Options',
          value: 'SAMEORIGIN'
        },
        {
          key: 'X-Content-Type-Options',
          value: 'nosniff'
        },
        {
          key: 'Referrer-Policy',
          value: 'origin-when-cross-origin'
        },
        {
          key: 'Content-Security-Policy',
          value: "default-src 'self'; script-src 'self' 'unsafe-eval' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data: https://*.linkedin.com; font-src 'self'; connect-src 'self' https://*.linkedin.com;"
        }
      ]
    }
  ];
}
```

---

## Environment Variables

### Required Variables

| Variable | Purpose | Required | Format |
|----------|---------|----------|--------|
| `DATABASE_URL` | PostgreSQL connection | Yes | `postgresql://user:pass@host:port/db` |
| `JWT_SECRET` | JWT signing key | Yes | Min 32 characters |
| `ENCRYPTION_KEY` | API key encryption | Yes | Exactly 32 characters |
| `RESEND_API_KEY` | Email service | No (dev mode) | `re_...` |
| `FROM_EMAIL` | Sender email | No | `noreply@hookedin.app` |
| `CRON_SECRET` | Scheduler auth | Yes | Random string |
| `LINKEDIN_CLIENT_ID` | LinkedIn OAuth | For LinkedIn auth | From LinkedIn Developer |
| `LINKEDIN_CLIENT_SECRET` | LinkedIn OAuth | For LinkedIn auth | From LinkedIn Developer |
| `GITHUB_CLIENT_ID` | GitHub OAuth | For GitHub auth | From GitHub Settings |
| `GITHUB_CLIENT_SECRET` | GitHub OAuth | For GitHub auth | From GitHub Settings |

### Security Requirements

1. **Never commit `.env` files** - Add to `.gitignore`
2. **Use strong secrets** - Generate with: `openssl rand -base64 32`
3. **Rotate secrets regularly** - Especially after team changes
4. **Separate environments** - Different secrets for dev/staging/prod

---

## Database Security

### Connection Security

```typescript
// lib/prisma.ts
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' 
    ? { rejectUnauthorized: true }  // Verify SSL cert in prod
    : { rejectUnauthorized: false }, // Allow self-signed in dev
  max: 20,  // Max connections
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});
```

### Data Protection

| Data Type | Storage | Protection |
|-----------|---------|------------|
| Passwords | Hashed (bcrypt) | One-way hash |
| API Keys | Encrypted (AES-256-GCM) | At-rest encryption |
| Email | Plaintext | Access control |
| LinkedIn Tokens | Plaintext | Access control |
| Payment Proofs | Binary (encrypted storage) | Access control |

---

## Security Checklist

### Deployment Checklist

- [ ] Set strong `JWT_SECRET` (no fallback)
- [ ] Set `ENCRYPTION_KEY` (exactly 32 characters)
- [ ] Configure `CRON_SECRET`
- [ ] Enable HTTPS only
- [ ] Set `NODE_ENV=production`
- [ ] Configure CORS for production domain
- [ ] Enable SSL certificate validation
- [ ] Set up rate limiting
- [ ] Configure security headers
- [ ] Review admin accounts
- [ ] Enable audit logging

### Development Checklist

- [ ] Never log sensitive data (passwords, tokens)
- [ ] Validate all inputs
- [ ] Use parameterized queries
- [ ] Check authentication on all API routes
- [ ] Check authorization for admin features
- [ ] Handle errors without exposing internals
- [ ] Review dependencies for vulnerabilities

---

## Incident Response

### Security Incident Process

1. **Identify** - Detect and confirm the incident
2. **Contain** - Limit the damage
   - Revoke compromised tokens
   - Disable affected accounts
   - Block malicious IPs
3. **Eradicate** - Remove the threat
   - Fix vulnerability
   - Rotate secrets
   - Patch systems
4. **Recover** - Restore normal operations
   - Verify fixes
   - Re-enable services
   - Monitor for recurrence
5. **Learn** - Post-incident review
   - Document what happened
   - Update security measures
   - Train team

### Contact

For security issues, contact: security@hookedin.app

---

## Security Updates

Last updated: 2024-01-18

### Recent Changes

- ✅ Implemented rate limiting on all auth endpoints
- ✅ Added security headers (HSTS, CSP, X-Frame-Options)
- ✅ Fixed JWT fallback secret vulnerability
- ✅ Enhanced input validation across all APIs

### Planned Improvements

- [ ] Implement refresh token rotation
- [ ] Add account lockout after failed attempts
- [ ] Enable 2FA for admin accounts
- [ ] Add request signing for webhooks
