# Subscription Upgrade Flow

## Overview

HookedIn provides a complete subscription upgrade flow that allows users to upgrade from Free to paid tiers (Starter, Pro, Business). The system supports:

1. **Upgrade Page** - View and select plans
2. **Payment Proof Upload** - Manual payment verification (transitional)
3. **Admin Review** - Admin approves payment and activates subscription
4. **Coupon Redemption** - Beta users can redeem coupon codes
5. **Trial System** - Admin can grant free trials

## User Flow

### 1. View Upgrade Options

**Page**: `/upgrade`

**Features**:
- Display all paid plans (Starter, Pro, Business)
- Show current plan with indicator
- Highlight most popular plan (Pro)
- Dynamic pricing from database
- Compare features side-by-side
- FAQ section

**User Actions**:
- View plan details
- Compare features
- Select plan to upgrade
- Click "Upgrade to [Plan]" button

### 2. Payment Proof Upload

**Page**: `/payment/upload?plan=starter`

**Features**:
- Display selected plan and price
- Show payment instructions
- Display admin's payment details (bank, PayPal, UPI, etc.)
- Copy payment details to clipboard
- Upload payment proof screenshot
- Add transaction details

**User Actions**:
- Make payment via bank transfer, PayPal, etc.
- Take screenshot of payment confirmation
- Upload screenshot
- Fill in payment details (amount, method, transaction ID)
- Submit for admin review

### 3. Admin Review

**Page**: `/admin/payments`

**Admin Actions**:
- View pending payment proofs
- Review payment screenshot
- Verify payment details
- Approve or reject payment
- Add admin comments

**On Approval**:
- User's subscription tier updated
- Credits allocated based on plan
- Subscription status set to "active"
- User notified (future: email notification)

### 4. Subscription Activated

**User Experience**:
- Access to paid features unlocked
- Credits available for use
- Can schedule posts
- Can post now to LinkedIn
- Access to analytics (Pro+)

## Alternative Flows

### Coupon Redemption

**Page**: `/redeem`

**Features**:
- Enter coupon code
- Validate code (active, not expired, not max uses)
- Instant activation (no payment needed)
- Trial period based on coupon duration

**Use Cases**:
- Beta testing
- Promotional campaigns
- Influencer partnerships
- Customer support (trial extensions)

### Admin-Granted Trials

**Page**: `/admin/trials`

**Features**:
- Admin selects user
- Choose tier (Starter, Pro, Business)
- Choose duration (1 week, 1 month)
- Instant activation
- Can revoke at any time

**Use Cases**:
- Beta testing
- Customer support
- Sales demos
- Partner trials

## Technical Implementation

### Database Schema

```prisma
model User {
  // Subscription fields
  subscriptionTier      String    @default("free")
  subscriptionStatus    String    @default("inactive")
  subscriptionEndsAt    DateTime?
  subscriptionStartDate DateTime?
  subscriptionEndDate   DateTime?
  
  // Credits
  creditsRemaining      Int?      @default(0)
  creditsTotal          Int?      @default(0)
  creditsResetDate      DateTime?
  
  // Trial management
  trialEndsAt           DateTime?
  trialGrantedBy        String?
  trialGrantedAt        DateTime?
  usedCouponCode        String?
  
  // Stripe (future)
  stripeCustomerId      String?
  stripeSubscriptionId  String?
}

model PaymentProof {
  id                String   @id @default(uuid())
  userId            String
  amount            Float
  currency          String   @default("USD")
  paymentMethod     String
  transactionId     String?
  proofImage        Bytes
  imageType         String
  notes             String?
  status            String   @default("pending") // pending, approved, rejected
  adminComment      String?
  reviewedBy        String?
  reviewedAt        DateTime?
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt
}

model Coupon {
  id              String   @id @default(uuid())
  code            String   @unique
  tier            String   // starter, pro, business
  durationMonths  Int      @default(1)
  maxUses         Int?
  usedCount       Int      @default(0)
  isActive        Boolean  @default(true)
  expiresAt       DateTime?
  createdBy       String
  createdAt       DateTime @default(now())
}
```

### API Endpoints

#### GET /api/pricing

Fetch current pricing (dynamic or default).

**Response**:
```json
{
  "pricing": [
    {
      "id": "starter",
      "name": "Starter",
      "price": 19,
      "credits": 100,
      "description": "For individual creators",
      "features": [...]
    }
  ]
}
```

#### GET /api/user/subscription

Fetch current user's subscription status.

**Response**:
```json
{
  "user": {
    "subscriptionTier": "free",
    "subscriptionStatus": "inactive",
    "creditsRemaining": 0,
    "creditsTotal": 0,
    "subscriptionEndsAt": null
  }
}
```

#### POST /api/payment/upload-proof

Upload payment proof for manual verification.

**Request** (FormData):
```typescript
{
  amount: "19",
  currency: "USD",
  paymentMethod: "Bank Transfer",
  transactionId: "TXN123456",
  notes: "Plan: starter\nPaid via bank transfer",
  proofImage: File
}
```

**Response**:
```json
{
  "success": true,
  "message": "Payment proof submitted successfully"
}
```

#### POST /api/coupons/redeem

Redeem coupon code.

**Request**:
```json
{
  "code": "BETA2024"
}
```

**Response**:
```json
{
  "success": true,
  "message": "Coupon redeemed successfully",
  "tier": "pro",
  "expiresAt": "2026-06-12T00:00:00Z"
}
```

#### POST /api/admin/trials

Grant free trial to user (admin only).

**Request**:
```json
{
  "userId": "user-uuid",
  "tier": "pro",
  "duration": "1_month"
}
```

**Response**:
```json
{
  "success": true,
  "message": "Trial granted successfully",
  "expiresAt": "2026-06-12T00:00:00Z"
}
```

## Payment Methods Supported

### Bank Transfer

**Details Provided**:
- Bank name
- Account holder name
- IBAN (international)
- SWIFT/BIC code
- Account number (US)
- Routing number (US)
- Country

**User Process**:
1. Copy bank details
2. Make transfer via online banking
3. Take screenshot of confirmation
4. Upload screenshot with transaction ID

### PayPal

**Details Provided**:
- PayPal email address

**User Process**:
1. Send payment to PayPal email
2. Take screenshot of confirmation
3. Upload screenshot with transaction ID

### UPI (India)

**Details Provided**:
- UPI ID

**User Process**:
1. Send payment via UPI app
2. Take screenshot of confirmation
3. Upload screenshot with transaction ID

### Cryptocurrency

**Details Provided** (if configured):
- Wallet address
- Supported coins

**User Process**:
1. Send crypto to wallet address
2. Take screenshot of transaction
3. Upload screenshot with transaction hash

## Admin Workflow

### Review Payment Proofs

1. **Navigate** to `/admin/payments`
2. **View** pending payment proofs
3. **Check** payment screenshot
4. **Verify** amount and details match
5. **Approve** or **Reject** with comment

### On Approval

**Automatic Actions**:
```typescript
// Update user subscription
await prisma.user.update({
  where: { id: userId },
  data: {
    subscriptionTier: tier, // starter, pro, business
    subscriptionStatus: 'active',
    subscriptionStartDate: new Date(),
    subscriptionEndDate: nextMonth,
    creditsTotal: planCredits,
    creditsRemaining: planCredits,
    creditsResetDate: nextMonth,
  },
});

// Update payment proof status
await prisma.paymentProof.update({
  where: { id: proofId },
  data: {
    status: 'approved',
    reviewedBy: adminId,
    reviewedAt: new Date(),
    adminComment: comment,
  },
});

// Log activity
await prisma.activityLog.create({
  data: {
    userId,
    action: 'subscription_activated',
    metadata: JSON.stringify({ tier, method: 'payment_proof' }),
  },
});
```

### Grant Trial

1. **Navigate** to `/admin/trials`
2. **Search** for user by email
3. **Select** tier (Starter, Pro, Business)
4. **Choose** duration (1 week, 1 month)
5. **Click** "Grant Trial"

**Automatic Actions**:
```typescript
await prisma.user.update({
  where: { id: userId },
  data: {
    subscriptionTier: tier,
    subscriptionStatus: 'trial',
    trialEndsAt: expiryDate,
    trialGrantedBy: adminId,
    trialGrantedAt: new Date(),
    creditsTotal: planCredits,
    creditsRemaining: planCredits,
  },
});
```

### Create Coupon

1. **Navigate** to `/admin/coupons`
2. **Click** "Create Coupon"
3. **Fill** details:
   - Code (e.g., "BETA2024")
   - Tier (Starter, Pro, Business)
   - Duration (1-12 months)
   - Max uses (optional)
   - Expiration date (optional)
4. **Click** "Create"

## User Experience

### Upgrade Button Locations

**Dashboard**:
- Prominent "Upgrade" button in header
- Credit balance with upgrade prompt
- Feature locked messages with upgrade CTA

**Generate Page**:
- "Out of credits" message with upgrade link
- Credit counter with upgrade button

**Schedule Page**:
- "Scheduling requires Pro" message (for Free users)
- Upgrade prompt in empty state

**Settings Page**:
- Subscription section with current plan
- "Upgrade Plan" button

### Upgrade Prompts

**When to Show**:
- User runs out of credits
- User tries to access paid feature
- User reaches free tier limits
- Periodic reminders (non-intrusive)

**Prompt Design**:
```typescript
<div className="upgrade-prompt">
  <h3>Upgrade to Pro</h3>
  <p>You've used all your free credits. Upgrade to continue creating amazing content!</p>
  <ul>
    <li>300 credits/month</li>
    <li>Unlimited scheduling</li>
    <li>Analytics dashboard</li>
    <li>Priority support</li>
  </ul>
  <button onClick={() => router.push('/upgrade')}>
    Upgrade Now
  </button>
</div>
```

### Success Messages

**After Payment Upload**:
```
✅ Payment Proof Submitted!

Your payment proof has been submitted successfully. 
Our admin team will review it within 24 hours and 
activate your Pro subscription.

You'll receive an email confirmation once approved.
```

**After Coupon Redemption**:
```
🎉 Coupon Redeemed!

Your Pro subscription is now active!
You have 300 credits to use this month.

Start creating amazing LinkedIn content now!
```

**After Trial Grant**:
```
🚀 Trial Activated!

You now have access to Pro features for 1 month.
Enjoy 300 credits and all Pro features!

Trial expires on: June 12, 2026
```

## Future Enhancements

### Phase 1: Stripe Integration (Recommended)

**Benefits**:
- Automated payment processing
- Instant subscription activation
- Recurring billing
- No manual review needed
- Better user experience

**Implementation**:
```typescript
// Create Stripe checkout session
const session = await stripe.checkout.sessions.create({
  customer_email: user.email,
  line_items: [
    {
      price: stripePriceId, // price_1234567890
      quantity: 1,
    },
  ],
  mode: 'subscription',
  success_url: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard?success=true`,
  cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/upgrade`,
});

// Redirect to Stripe checkout
router.push(session.url);
```

### Phase 2: Multiple Payment Gateways

- Stripe (credit cards)
- PayPal (direct integration)
- Razorpay (India)
- Paddle (global)
- Crypto payments (Coinbase Commerce)

### Phase 3: Advanced Features

- Annual billing (discount)
- Custom plans
- Add-on credits
- Team billing
- Invoice generation
- Tax handling
- Refund processing

## Troubleshooting

### Payment Proof Not Approved

**Common Reasons**:
- Screenshot unclear or cropped
- Amount doesn't match plan price
- Payment method not recognized
- Transaction ID missing or invalid

**Solution**:
- Admin adds comment explaining issue
- User can resubmit with correct information
- Admin can contact user for clarification

### Coupon Not Working

**Common Issues**:
- Code expired
- Max uses reached
- Code deactivated
- Already used by user

**Solution**:
- Check coupon status in admin panel
- Create new coupon if needed
- Grant trial manually as alternative

### Trial Expired

**User Options**:
1. Upload payment proof to upgrade
2. Redeem coupon code (if available)
3. Contact support for extension

**Admin Options**:
1. Grant new trial
2. Approve pending payment
3. Create custom coupon

## Related Documentation

- [Admin Trials & Coupons](./admin-trials-and-coupons.md)
- [Admin Dynamic Pricing](./admin-dynamic-pricing.md)
- [Subscription Flow Verification](./subscription-flow-verification.md)
- [AGENTS.md](../AGENTS.md) - Business model

---

**Last Updated**: May 12, 2026  
**Version**: 1.0  
**Status**: Production Ready  
**Build**: ✅ Passing
