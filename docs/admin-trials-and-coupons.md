# Admin Trials and Coupons System

## Overview

HookedIn includes a comprehensive admin system for managing free trials and coupon codes during the beta phase. This allows you to:

1. **Grant Free Trials**: Give users 1 week or 1 month of free access to any tier
2. **Create Coupon Codes**: Generate codes that bypass payment for beta testers
3. **Revoke Access**: Remove trial access at any time
4. **Track Usage**: Monitor who's using trials and coupons

## Features

### Free Trials Management
- Grant trials for 1 week or 1 month
- Choose tier: Starter, Pro, or Business
- Revoke trials at any time
- Track who granted each trial
- View active, expired, and coupon-based users

### Coupon Codes
- Create unlimited coupon codes
- Set tier, duration, and expiration
- Limit max uses (or unlimited)
- Activate/deactivate codes
- Track redemptions
- Copy codes to clipboard

## Database Schema

### User Fields (Added)
```prisma
trialEndsAt           DateTime? // When trial expires
trialGrantedBy        String?   // Admin who granted trial
trialGrantedAt        DateTime? // When trial was granted
usedCouponCode        String?   // Which coupon was used
```

### Coupon Model
```prisma
model Coupon {
  id              String
  code            String   @unique
  description     String?
  tier            String   // starter, pro, business
  durationMonths  Int      // How many months
  maxUses         Int?     // null = unlimited
  usedCount       Int
  isActive        Boolean
  expiresAt       DateTime?
  createdBy       String   // Admin user ID
  creator         User
  usages          CouponUsage[]
}
```

### CouponUsage Model
```prisma
model CouponUsage {
  id        String
  couponId  String
  userId    String
  usedAt    DateTime
  coupon    Coupon
  user      User
  
  @@unique([couponId, userId]) // One use per user
}
```

## Admin Pages

### 1. Trials Management (`/admin/trials`)

**Features**:
- View all users with trial information
- See active trials, expired trials, and coupon users
- Grant new trials with custom duration and tier
- Revoke trials instantly
- Track who granted each trial

**Stats Dashboard**:
- Active Trials count
- Expired Trials count
- Coupon Users count

**Actions**:
- **Grant Trial**: Select user, duration (1 week/1 month), and tier
- **Revoke Trial**: Instantly downgrade user to free tier

### 2. Coupons Management (`/admin/coupons`)

**Features**:
- Create unlimited coupon codes
- View all coupons with usage stats
- Activate/deactivate coupons
- Delete coupons
- Copy codes to clipboard
- See recent redemptions

**Stats Dashboard**:
- Total Coupons
- Active Coupons
- Total Uses
- Expired Coupons

**Coupon Card Shows**:
- Code (with copy button)
- Description
- Tier and duration
- Usage count (X / max or ∞)
- Expiration date
- Status (Active/Inactive)
- Recent users who redeemed

## User Pages

### Coupon Redemption (`/redeem`)

**Features**:
- Simple, clean interface
- Enter coupon code
- Instant redemption
- Success/error messages
- Auto-redirect to dashboard

**User Experience**:
1. User enters coupon code
2. System validates code
3. Grants access immediately
4. Updates subscription status
5. Redirects to dashboard

## API Endpoints

### Admin Endpoints

#### GET `/api/admin/trials`
List all users with trial information

**Response**:
```json
{
  "users": [
    {
      "id": "uuid",
      "email": "user@example.com",
      "name": "John Doe",
      "subscriptionTier": "pro",
      "subscriptionStatus": "trial",
      "trialEndsAt": "2026-06-11T00:00:00Z",
      "trialGrantedAt": "2026-05-11T00:00:00Z",
      "usedCouponCode": null,
      "trialGranter": {
        "name": "Admin",
        "email": "admin@example.com"
      }
    }
  ]
}
```

#### POST `/api/admin/trials`
Grant free trial to a user

**Request**:
```json
{
  "userId": "uuid",
  "duration": "1month", // or "1week"
  "tier": "pro" // starter, pro, or business
}
```

**Response**:
```json
{
  "success": true,
  "message": "Trial granted successfully",
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "tier": "pro",
    "trialEndsAt": "2026-06-11T00:00:00Z"
  }
}
```

#### DELETE `/api/admin/trials?userId=uuid`
Revoke trial access

**Response**:
```json
{
  "success": true,
  "message": "Trial revoked successfully",
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "tier": "free"
  }
}
```

#### GET `/api/admin/coupons`
List all coupons with usage data

**Response**:
```json
{
  "coupons": [
    {
      "id": "uuid",
      "code": "BETA2024",
      "description": "Beta tester access",
      "tier": "pro",
      "durationMonths": 3,
      "maxUses": 100,
      "usedCount": 45,
      "isActive": true,
      "expiresAt": "2026-12-31T00:00:00Z",
      "creator": {
        "name": "Admin",
        "email": "admin@example.com"
      },
      "usages": [
        {
          "user": {
            "email": "user@example.com",
            "name": "John Doe"
          },
          "usedAt": "2026-05-11T00:00:00Z"
        }
      ]
    }
  ]
}
```

#### POST `/api/admin/coupons`
Create new coupon code

**Request**:
```json
{
  "code": "BETA2024",
  "description": "Beta tester access",
  "tier": "pro",
  "durationMonths": 3,
  "maxUses": 100, // or null for unlimited
  "expiresAt": "2026-12-31" // or null for no expiration
}
```

**Response**:
```json
{
  "success": true,
  "message": "Coupon created successfully",
  "coupon": {
    "id": "uuid",
    "code": "BETA2024",
    "tier": "pro",
    "durationMonths": 3
  }
}
```

#### PATCH `/api/admin/coupons/[id]`
Activate/deactivate coupon

**Request**:
```json
{
  "isActive": false
}
```

#### DELETE `/api/admin/coupons/[id]`
Delete coupon

### Public Endpoints

#### POST `/api/coupons/redeem`
Redeem a coupon code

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
  "message": "Coupon redeemed successfully! You now have 3 month(s) of pro access.",
  "subscription": {
    "tier": "pro",
    "status": "active",
    "endsAt": "2026-08-11T00:00:00Z",
    "credits": 300
  }
}
```

**Error Responses**:
- `404`: Invalid coupon code
- `400`: Coupon inactive, expired, max uses reached, or already used by user

## Usage Examples

### Grant a Trial

1. Go to `/admin/trials`
2. Find the user in the list
3. Click "Grant Trial"
4. Select duration (1 week or 1 month)
5. Select tier (Starter, Pro, or Business)
6. Click "Grant Trial"

User immediately gets:
- Access to selected tier features
- Credits for that tier
- Trial expiration date set
- Subscription status set to "trial"

### Create a Coupon

1. Go to `/admin/coupons`
2. Click "Create Coupon"
3. Enter code (e.g., "BETA2024")
4. Add description (optional)
5. Select tier
6. Set duration in months
7. Set max uses (optional)
8. Set expiration date (optional)
9. Click "Create Coupon"

### Share a Coupon

1. Go to `/admin/coupons`
2. Find the coupon
3. Click the copy icon next to the code
4. Share with users: "Go to hookedin.com/redeem and enter code: BETA2024"

### Revoke a Trial

1. Go to `/admin/trials`
2. Find the user with active trial
3. Click "Revoke"
4. Confirm action

User immediately:
- Loses access to paid features
- Downgraded to free tier
- Gets 10 free tier credits
- Trial dates cleared

## Best Practices

### For Beta Testing

1. **Create Time-Limited Coupons**:
   ```
   Code: BETA2024
   Duration: 3 months
   Expires: End of beta period
   Max Uses: 100
   ```

2. **Grant Individual Trials**:
   - Use for VIP testers
   - Track who you gave access to
   - Easy to revoke if needed

3. **Monitor Usage**:
   - Check coupon redemption rates
   - See which users are active
   - Identify power users

### Coupon Naming Conventions

- `BETA2024` - General beta access
- `EARLYBIRD` - Early adopters
- `FOUNDER50` - First 50 users
- `INFLUENCER` - For influencers
- `PARTNER` - For partners
- `TEAM` - For team testing

### Trial Duration Guidelines

- **1 Week**: Quick testing, specific feature validation
- **1 Month**: Full product evaluation, content creators

### Tier Selection

- **Starter**: Basic testers, light users
- **Pro**: Most beta testers, active creators
- **Business**: Power users, agencies, partners

## Security Considerations

1. **Admin Only**: All trial/coupon management requires admin role
2. **One Use Per User**: Users can only redeem each coupon once
3. **Audit Logging**: All actions are logged in activity_logs
4. **Validation**: Codes are validated for expiration, max uses, and status

## Monitoring

### Key Metrics to Track

1. **Trial Conversion**: How many trials convert to paid?
2. **Coupon Redemption Rate**: % of codes actually used
3. **Active Trial Users**: Current users on trial
4. **Expired Trials**: Users who didn't convert
5. **Most Popular Coupons**: Which codes are used most

### Activity Logs

All actions are logged:
- `grant_trial` - Admin granted trial
- `revoke_trial` - Admin revoked trial
- `create_coupon` - Admin created coupon
- `activate_coupon` - Admin activated coupon
- `deactivate_coupon` - Admin deactivated coupon
- `delete_coupon` - Admin deleted coupon
- `redeem_coupon` - User redeemed coupon

## Troubleshooting

### User Can't Redeem Coupon

**Check**:
1. Is coupon active?
2. Has it expired?
3. Max uses reached?
4. User already used it?
5. Code entered correctly (case-insensitive)?

### Trial Not Working

**Check**:
1. Trial end date in future?
2. Subscription status is "trial"?
3. Credits were granted?
4. User has correct tier?

### Coupon Not Appearing

**Check**:
1. Coupon created successfully?
2. Database connection working?
3. Admin has correct permissions?

## Future Enhancements

- [ ] Bulk trial grants (CSV upload)
- [ ] Automatic trial expiration emails
- [ ] Coupon analytics dashboard
- [ ] Referral coupon generation
- [ ] Trial extension requests
- [ ] Coupon templates
- [ ] Usage reports export

---

**Status**: ✅ Fully Implemented  
**Build Status**: ✅ Passing  
**Last Updated**: May 11, 2026  
**Version**: 1.0
