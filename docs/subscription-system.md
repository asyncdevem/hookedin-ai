# Subscription Management System

## Overview
HookedIn uses a credits-based subscription system with four tiers: Free, Starter, Pro, and Business. This document covers the complete subscription management implementation.

## Database Schema

### New Fields Added to User Model

```prisma
model User {
  // ... existing fields ...
  
  // Credits system
  creditsRemaining      Int?      @default(0)
  creditsTotal          Int?      @default(0)
  creditsResetDate      DateTime?
  subscriptionStartDate DateTime?
  subscriptionEndDate   DateTime?
  
  @@index([subscriptionTier])
  @@index([creditsResetDate])
}
```

### Migration Required

Run the migration SQL file to add these fields:

```bash
# Apply migration
psql $DATABASE_URL < prisma/migrations/add_credits_system.sql

# Or use Prisma
npx prisma db push
npx prisma generate
```

## Pricing Configuration

All pricing is centralized in `config/pricing.ts`:

```typescript
export const PRICING_PLANS: PricingPlan[] = [
  {
    id: 'free',
    price: 0,
    credits: 10, // One-time trial
    // ...
  },
  {
    id: 'starter',
    price: 19,
    credits: 100,
    // ...
  },
  {
    id: 'pro',
    price: 49,
    credits: 300,
    popular: true,
    // ...
  },
  {
    id: 'business',
    price: 99,
    credits: 750,
    // ...
  },
];
```

### Updating Prices

To change pricing across the entire app:

1. Edit `config/pricing.ts`
2. Update the `PRICING_PLANS` array
3. Rebuild the app: `npm run build`

All pages (upgrade, subscription, dashboard) will automatically reflect the new pricing.

## API Endpoints

### GET /api/user/subscription
Fetch current user's subscription details.

**Response:**
```json
{
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "subscriptionTier": "pro",
    "subscriptionStatus": "active",
    "creditsRemaining": 250,
    "creditsTotal": 300,
    "creditsResetDate": "2026-06-11T00:00:00Z",
    "subscriptionStartDate": "2026-05-11T00:00:00Z",
    "subscriptionEndDate": null
  }
}
```

### POST /api/user/subscription
Update subscription (admin/webhook use).

**Request:**
```json
{
  "tier": "pro",
  "status": "active",
  "creditsTotal": 300,
  "creditsRemaining": 300,
  "creditsResetDate": "2026-06-11T00:00:00Z"
}
```

### DELETE /api/user/subscription
Cancel subscription (keeps access until end date).

**Response:**
```json
{
  "success": true,
  "message": "Subscription canceled successfully",
  "accessUntil": "2026-06-11T00:00:00Z"
}
```

## Pages

### /subscription
Full subscription management interface:
- Current plan overview
- Credits usage with visual progress bar
- Billing information
- Available plans comparison
- Upgrade/cancel actions

### /upgrade
Public pricing page:
- All 4 plans displayed
- Feature comparison table
- FAQ section
- CTA for upgrades

### /dashboard
Shows subscription status banner for free users with link to manage subscription.

## Credit System

### Credit Consumption

Defined in `config/pricing.ts`:

```typescript
export const CREDIT_COSTS = {
  basicPost: 1,        // <300 words
  longPost: 2,         // 300-800 words
  postWithImage: 3,    // Future feature
  bulkGeneration: 1,   // Per post
  regenerate: 0.5,     // 50% discount
};
```

### Credit Deduction Logic

```typescript
// Example: Deduct credits for AI generation
const cost = postLength > 300 ? CREDIT_COSTS.longPost : CREDIT_COSTS.basicPost;

if (user.creditsRemaining < cost) {
  return { error: 'Insufficient credits' };
}

await prisma.user.update({
  where: { id: userId },
  data: {
    creditsRemaining: { decrement: cost }
  }
});
```

### Credit Reset

Credits reset monthly on the anniversary of subscription start:

```typescript
// Check if reset is due
const now = new Date();
if (user.creditsResetDate && now >= user.creditsResetDate) {
  const plan = getPlanById(user.subscriptionTier);
  
  await prisma.user.update({
    where: { id: userId },
    data: {
      creditsRemaining: plan.credits,
      creditsResetDate: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)
    }
  });
}
```

### Credit Rollover

Unused credits rollover based on plan limits:

```typescript
const plan = getPlanById(user.subscriptionTier);
const rolloverAmount = Math.min(
  user.creditsRemaining,
  plan.limits.creditRollover
);

await prisma.user.update({
  where: { id: userId },
  data: {
    creditsRemaining: plan.credits + rolloverAmount,
    creditsResetDate: nextResetDate
  }
});
```

## Subscription Lifecycle

### 1. New User Signup
```typescript
// Default: Free tier with 10 trial credits
{
  subscriptionTier: 'free',
  subscriptionStatus: 'active',
  creditsTotal: 10,
  creditsRemaining: 10,
  creditsResetDate: null, // One-time only
}
```

### 2. Upgrade to Paid Plan
```typescript
// User uploads payment proof or Stripe webhook
{
  subscriptionTier: 'pro',
  subscriptionStatus: 'active',
  creditsTotal: 300,
  creditsRemaining: 300,
  creditsResetDate: new Date(+30 days),
  subscriptionStartDate: new Date(),
  subscriptionEndDate: null,
}
```

### 3. Monthly Renewal
```typescript
// Automatic on creditsResetDate
{
  creditsRemaining: 300, // Reset to plan total
  creditsResetDate: new Date(+30 days), // Next month
}
```

### 4. Cancellation
```typescript
// User cancels, keeps access until end date
{
  subscriptionStatus: 'canceled',
  subscriptionEndDate: creditsResetDate, // End of billing period
}
```

### 5. Subscription Expires
```typescript
// After subscriptionEndDate passes
{
  subscriptionTier: 'free',
  subscriptionStatus: 'inactive',
  creditsRemaining: 0,
  creditsTotal: 0,
  creditsResetDate: null,
}
```

## Feature Access Control

### Check Subscription Tier

```typescript
import { canAccessFeature } from '@/config/pricing';

// Check if user can access a feature
if (!canAccessFeature(user.subscriptionTier, 'pro')) {
  return { error: 'This feature requires Pro plan or higher' };
}
```

### Check Credits

```typescript
// Before AI generation
if (user.creditsRemaining < requiredCredits) {
  return { 
    error: 'Insufficient credits',
    upgradePrompt: true,
    creditsNeeded: requiredCredits,
    creditsAvailable: user.creditsRemaining
  };
}
```

### Check Scheduling Limits

```typescript
const plan = getPlanById(user.subscriptionTier);

if (plan.limits.scheduling !== 'unlimited') {
  const scheduledCount = await prisma.scheduledPost.count({
    where: {
      userId,
      status: 'pending',
      scheduledFor: { gte: startOfMonth }
    }
  });

  if (scheduledCount >= plan.limits.scheduling) {
    return { error: 'Monthly scheduling limit reached' };
  }
}
```

## Admin Functions

### Manually Adjust Credits

```typescript
// Admin endpoint: POST /api/admin/users/[id]/credits
await prisma.user.update({
  where: { id: userId },
  data: {
    creditsRemaining: { increment: amount },
    creditsTotal: { increment: amount }
  }
});

// Log the adjustment
await prisma.activityLog.create({
  data: {
    userId: adminId,
    action: 'credits_adjusted',
    details: `Added ${amount} credits to user ${userId}`
  }
});
```

### Approve Payment Proof

```typescript
// When admin approves payment
const plan = getPlanById(requestedTier);

await prisma.user.update({
  where: { id: userId },
  data: {
    subscriptionTier: requestedTier,
    subscriptionStatus: 'active',
    creditsTotal: plan.credits,
    creditsRemaining: plan.credits,
    creditsResetDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    subscriptionStartDate: new Date(),
  }
});
```

## Future: Stripe Integration

### Webhook Handler

```typescript
// POST /api/webhooks/stripe
export async function POST(req: Request) {
  const sig = req.headers.get('stripe-signature');
  const event = stripe.webhooks.constructEvent(body, sig, webhookSecret);

  switch (event.type) {
    case 'customer.subscription.created':
      // Activate subscription
      break;
    case 'customer.subscription.updated':
      // Update subscription
      break;
    case 'customer.subscription.deleted':
      // Cancel subscription
      break;
    case 'invoice.payment_succeeded':
      // Reset credits
      break;
  }
}
```

## Testing

### Test Scenarios

1. **Free User Upgrade**
   - Start with free tier
   - Upload payment proof
   - Admin approves
   - Verify credits added
   - Verify features unlocked

2. **Credit Consumption**
   - Generate AI post
   - Verify credits deducted
   - Try with insufficient credits
   - Verify error handling

3. **Monthly Reset**
   - Set creditsResetDate to past
   - Trigger reset logic
   - Verify credits restored
   - Verify rollover applied

4. **Cancellation**
   - Cancel active subscription
   - Verify status = 'canceled'
   - Verify access until end date
   - Verify downgrade after end date

5. **Upgrade Mid-Cycle**
   - Upgrade from Starter to Pro
   - Verify immediate credit top-up
   - Verify prorated billing (future)

## Monitoring

### Key Metrics to Track

1. **Subscription Metrics**
   - Active subscriptions by tier
   - Monthly recurring revenue (MRR)
   - Churn rate
   - Upgrade/downgrade rates

2. **Credit Usage**
   - Average credits used per user
   - Credits remaining distribution
   - Feature adoption by credits spent

3. **Conversion Metrics**
   - Free to paid conversion rate
   - Trial credit usage rate
   - Time to first upgrade

### Database Queries

```sql
-- Active subscriptions by tier
SELECT subscription_tier, COUNT(*) 
FROM users 
WHERE subscription_status = 'active' 
GROUP BY subscription_tier;

-- Users running low on credits
SELECT email, credits_remaining, credits_total
FROM users
WHERE subscription_tier != 'free'
  AND (credits_remaining::float / credits_total) < 0.2;

-- Subscriptions expiring soon
SELECT email, subscription_tier, subscription_end_date
FROM users
WHERE subscription_status = 'canceled'
  AND subscription_end_date BETWEEN NOW() AND NOW() + INTERVAL '7 days';
```

## Troubleshooting

### Credits Not Resetting

1. Check `creditsResetDate` is set correctly
2. Verify cron job is running
3. Check for errors in activity logs
4. Manually trigger reset if needed

### Subscription Status Mismatch

1. Check Stripe webhook delivery
2. Verify payment proof approval
3. Check activity logs for status changes
4. Manually sync if needed

### Feature Access Issues

1. Verify `subscriptionTier` is correct
2. Check `subscriptionStatus` is 'active'
3. Verify feature gates in code
4. Check for expired subscriptions

## Security Considerations

1. **Credit Manipulation**
   - All credit operations are server-side
   - Atomic database transactions
   - Activity logging for audits

2. **Subscription Verification**
   - JWT tokens for authentication
   - Server-side tier checks
   - No client-side feature gates

3. **Payment Security**
   - Stripe handles payment processing
   - No credit card data stored
   - PCI compliance through Stripe

## Summary

The subscription system provides:
- ✅ **4 pricing tiers** with clear feature differentiation
- ✅ **Credits-based usage** with monthly resets and rollover
- ✅ **Centralized pricing** configuration
- ✅ **Full management UI** for users
- ✅ **Admin controls** for manual adjustments
- ✅ **Cancellation flow** with grace period
- ✅ **Future-ready** for Stripe integration

---

**Last Updated**: May 11, 2026  
**Version**: 1.0  
**Status**: Ready for Implementation
