# HookedIn Plans & Credits System

## Overview

HookedIn uses a credits-based subscription model with four tiers. This document explains the implementation details of the plans system, credit management, and access control.

## Table of Contents

- [Pricing Tiers](#pricing-tiers)
- [Credit System](#credit-system)
- [Feature Access Control](#feature-access-control)
- [Credit Consumption](#credit-consumption)
- [Credit Reset & Rollover](#credit-reset--rollover)
- [Admin Management](#admin-management)
- [API Endpoints](#api-endpoints)

---

## Pricing Tiers

### Four-Tier System

| Tier | Price | Credits | Scheduling | API Access |
|------|-------|---------|------------|------------|
| **Free** | $0 | 10 (one-time) | ❌ | ❌ |
| **Starter** | $19/mo | 100/mo | 10/month | ❌ |
| **Pro** | $49/mo | 300/mo | Unlimited | ✅ |
| **Business** | $99/mo | 750/mo | Unlimited | ✅ |

### Dynamic Pricing

Admins can override default prices via the database:

```typescript
// config/pricing.ts
export const PRICING_PLANS: PricingPlan[] = [
  { id: 'free', price: 0, credits: 10, ... },
  { id: 'starter', price: 19, credits: 100, ... },
  // ...
];
```

Admin panel: `/admin/pricing`

---

## Credit System

### Credit Costs

| Operation | Credits |
|-----------|---------|
| Basic Post (<300 words) | 1 |
| Long Post (300-800 words) | 2 |
| Post with Image | 3 |
| Bulk Generation (per post) | 1 |
| Regenerate/Edit | 0.5 |

**Format Tool is always FREE** - No credits required.

### Credit Storage

User model fields:

```typescript
creditsRemaining: Int      // Current available credits
creditsTotal: Int          // Monthly allocation
creditsResetDate: DateTime // When credits reset
```

### Checking Credits

```typescript
import { checkCredits } from '@/lib/credits';

const result = await checkCredits(userId, 'basicPost');
// { allowed: true, creditsNeeded: 1, creditsRemaining: 95 }
```

### Deducting Credits

```typescript
import { deductCredits } from '@/lib/credits';

const result = await deductCredits(userId, 'basicPost', {
  topic: 'AI trends',
  postType: 'educational',
});
// { success: true, creditsRemaining: 94 }
```

---

## Feature Access Control

### Subscription Check

```typescript
import { isPaidUser } from '@/lib/subscription';

const hasAccess = isPaidUser(
  user.subscriptionTier,
  user.subscriptionStatus,
  user.subscriptionEndsAt
);
```

### Tier-Based Features

| Feature | Free | Starter | Pro | Business |
|---------|------|---------|-----|----------|
| Format Tool | ✅ | ✅ | ✅ | ✅ |
| AI Generate | 10 credits | ✅ | ✅ | ✅ |
| Save Drafts | View only | ✅ | ✅ | ✅ |
| Schedule Posts | ❌ | 10/mo | Unlimited | Unlimited |
| Analytics | ❌ | ❌ | ✅ | ✅ |
| API Access | ❌ | ❌ | ✅ | ✅ |

### API-Level Enforcement

```typescript
// Example: /api/generate/route.ts
if (!isPaidUser(user.subscriptionTier, ...)) {
  return NextResponse.json(
    { error: 'This feature requires a Pro subscription', upgradeUrl: '/upgrade' },
    { status: 403 }
  );
}

// Check credits
const creditCheck = await checkCredits(userId, operation);
if (!creditCheck.allowed) {
  return NextResponse.json(
    { error: 'Insufficient credits', ...creditCheck },
    { status: 403 }
  );
}
```

---

## Credit Consumption

### Generation Flow

1. User submits generation request
2. Check subscription tier (paid users only)
3. Check available credits
4. Generate content
5. Deduct credits
6. Return content + credit info

### Response Format

```json
{
  "rawContent": "Generated post content...",
  "formattedContent": "Formatted for LinkedIn...",
  "creditsUsed": 1,
  "creditsRemaining": 94
}
```

### Credit Error Responses

```json
// Insufficient credits
{
  "error": "Insufficient credits. Need 1, have 0.",
  "upgradeUrl": "/upgrade",
  "feature": "generate",
  "creditsNeeded": 1,
  "creditsRemaining": 0
}
```

---

## Credit Reset & Rollover

### Monthly Reset

Credits reset on the monthly anniversary of subscription start:

```typescript
// lib/credits.ts
export async function resetMonthlyCredits(userId: string) {
  // Calculate rollover (unused up to limit)
  const rolloverAmount = Math.min(currentCredits, rolloverLimit);
  
  // New total = monthly allocation + rollover
  const newCredits = monthlyAllocation + rolloverAmount;
  
  // Update user
  await prisma.user.update({
    data: {
      creditsRemaining: newCredits,
      creditsResetDate: new Date(),
    },
  });
}
```

### Rollover Limits

| Tier | Max Rollover |
|------|--------------|
| Free | 0 |
| Starter | 50 |
| Pro | 150 |
| Business | 300 |

### Reset Schedule

Run reset via cron job or scheduled function:

```bash
# Check users needing reset
SELECT * FROM users 
WHERE credits_reset_date < NOW() - INTERVAL '1 month'
AND subscription_status = 'active';
```

---

## Admin Management

### Add Credits Manually

```typescript
// POST /api/admin/credits
{
  "userId": "user_123",
  "amount": 50,
  "reason": "Customer support refund"
}
```

### View Credit History

```typescript
// GET /api/admin/credits?userId=user_123
{
  "user": {
    "id": "user_123",
    "email": "user@example.com",
    "creditsRemaining": 150,
    "subscriptionTier": "pro"
  },
  "creditHistory": [
    { "action": "credit_deducted", "creditsDeducted": 1, ... },
    { "action": "credit_added", "amount": 50, ... }
  ]
}
```

### Admin Panel

Access at `/admin/credits` (admin only)

---

## API Endpoints

### User Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/user/subscription` | Get subscription info |
| GET | `/api/user/profile` | Get profile with credits |

### Admin Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/admin/pricing` | Get pricing config |
| POST | `/api/admin/pricing` | Update pricing |
| POST | `/api/admin/credits` | Add credits |
| GET | `/api/admin/credits?userId=xxx` | Get credit history |

### Generation Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/generate` | Generate post (consumes credits) |
| POST | `/api/schedule/create` | Schedule post (no credits) |

---

## Database Schema

### User Model

```prisma
model User {
  subscriptionTier     String    @default("free")
  subscriptionStatus   String    @default("inactive")
  subscriptionEndsAt   DateTime?
  
  // Credits
  creditsRemaining     Int?      @default(0)
  creditsTotal         Int?      @default(0)
  creditsResetDate     DateTime?
}
```

### Activity Log

```prisma
model ActivityLog {
  id        String   @id
  userId    String
  action    String   // credit_deducted, credit_added, credits_reset
  metadata  String?  // JSON with details
  createdAt DateTime @default(now())
}
```

---

## Best Practices

### 1. Always Check Before Deducting

```typescript
const check = await checkCredits(userId, operation);
if (!check.allowed) {
  return errorResponse;
}
// Then deduct
```

### 2. Handle Deduct Failures Gracefully

```typescript
const result = await deductCredits(...);
if (!result.success) {
  // Log but don't fail - user already got content
  console.error('Credit deduct failed:', result.error);
}
```

### 3. Show Credit Info in UI

Always display remaining credits prominently:
- Header/navbar credit counter
- Pre-generation confirmation with cost
- Post-generation summary

### 4. Clear Upgrade Paths

When credits run out:
- Show specific error message
- Link to upgrade page
- Display feature comparison

---

## Future Enhancements

- [ ] Stripe integration for automated billing
- [ ] Credit purchase top-ups
- [ ] Credit gifting between users
- [ ] Credit usage analytics
- [ ] Team/shared credit pools
- [ ] Promo code discounts

---

Last Updated: 2024-01-18
