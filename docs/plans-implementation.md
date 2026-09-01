# HookedIn Plans & Credits System

## Overview

HookedIn uses a credits-based subscription model with **five tiers** and **multi-period billing**. This document explains the implementation details of the plans system, credit management, and access control.

## Table of Contents

- [Pricing Tiers](#pricing-tiers)
- [Multi-Period Billing](#multi-period-billing)
- [Credit System](#credit-system)
- [Scheduling System](#scheduling-system)
- [Feature Access Control](#feature-access-control)
- [Credit Consumption](#credit-consumption)
- [Credit Reset & Rollover](#credit-reset--rollover)
- [Admin Management](#admin-management)
- [API Endpoints](#api-endpoints)

---

## Pricing Tiers

### Five-Tier System ⭐ UPDATED

| Tier | Monthly | Quarterly | Biannual | Annual | Credits/Mo | Scheduling |
|------|---------|-----------|----------|--------|------------|------------|
| **Free** | $0 | $0 | $0 | $0 | 10 (one-time) | 10/month |
| **BYOK** | $5 | $15 | $30 | $60 | Unlimited* | 50/month |
| **Starter** | $9 | $27 | $54 | $108 | 150 | 50/month |
| **Pro** | $19 | $57 | $114 | $228 | 300 | Unlimited |
| **Business** | $39 | $117 | $234 | $468 | 750 | Unlimited |

*BYOK = Bring Your Own (Gemini API) Key - requires user's personal API key

### Key Changes from Previous Pricing

1. **New BYOK Tier**: $5/month for unlimited AI (user provides Gemini key)
2. **Multi-Period Billing**: Monthly, quarterly (3mo), biannual (6mo), annual (12mo)
3. **Lower Starting Price**: Starter reduced from $19 to $9
4. **Scheduling Emphasis**: Added scheduling limits as core feature
5. **Flat Pricing**: No progressive discounts, simple per-month calculation

### Dynamic Pricing

Admins can adjust pricing via Admin Panel (`/admin/pricing`):

```typescript
// config/pricing.ts
export const PRICING_PLANS: PricingPlan[] = [
  { 
    id: 'free', 
    monthlyPrice: 0, 
    quarterlyPrice: 0,
    biannualPrice: 0,
    annualPrice: 0,
    monthlyCredits: 10,
    schedulingLimit: 10,
    ...
  },
  // ...
];
```

---

## Multi-Period Billing ⭐ NEW

### Billing Periods

Users can choose from four billing periods:

- **Monthly**: Pay per month, cancel anytime
- **Quarterly**: Pay for 3 months (flat rate: monthly × 3)
- **Biannual**: Pay for 6 months (flat rate: monthly × 6)
- **Annual**: Pay for 12 months (flat rate: monthly × 12)

### Pricing Philosophy

**Flat Per-Month Pricing** - No confusing discount tiers:
- Quarterly = Monthly × 3
- Biannual = Monthly × 6
- Annual = Monthly × 12

Example: Pro tier
- Monthly: $19
- Quarterly: $57 (not $51 with "10% discount")
- Biannual: $114 (not $102 with "20% discount")
- Annual: $228 (not $182 with "30% discount")

**Why?** Simplifies decision-making. Users choose commitment length, not discount optimization.

### Credit Distribution

Credits are distributed **monthly**, not upfront:
- Annual subscriber gets 300 credits/month for 12 months
- NOT 3,600 credits upfront

**Why?**
- Prevents gaming (users can't burn through year's credits in month 1)
- Matches natural usage patterns
- Simplifies accounting and refunds

### Database Fields

```typescript
// Users table
billing_period: 'monthly' | 'quarterly' | 'biannual' | 'annual'
creditsResetDate: DateTime  // Next credit refresh date

// pricing_config table
monthly_price: number
quarterly_price: number
biannual_price: number
annual_price: number
monthly_credits: number  // Credits distributed per month
```

---

## Scheduling System ⭐ NEW

### Scheduling Limits by Tier

| Tier | Scheduled Posts/Month | Reset Cycle |
|------|-----------------------|-------------|
| Free | 10 | Monthly |
| BYOK | 50 | Monthly |
| Starter | 50 | Monthly |
| Pro | Unlimited (999999) | N/A |
| Business | Unlimited (999999) | N/A |

### Database Fields

```typescript
// Users table
scheduling_limit: number       // Max posts this user can schedule per month
scheduled_posts_count: number  // Current month's usage (resets monthly)
```

### Enforcement

Scheduling limit checked at:
- `/api/schedule/create` - Blocks if `scheduled_posts_count >= scheduling_limit`
- `/api/ideas` - Shows remaining quota in UI

### Monthly Reset

Cron job runs at month start:
```typescript
// Reset all users' scheduled_posts_count to 0
await prisma.user.updateMany({
  data: { scheduled_posts_count: 0 }
});
```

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
