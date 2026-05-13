# Admin Dynamic Pricing Management

## Overview

HookedIn includes a dynamic pricing management system that allows administrators to adjust pricing and credits for all subscription tiers without changing code. This is useful for:

- Running promotional pricing campaigns
- A/B testing different price points
- Adjusting to market conditions
- Regional pricing strategies
- Beta testing pricing models

## Key Features

- **Flexible Pricing**: Adjust monthly price and credits for each tier
- **Plan Structure Preserved**: Features, limits, and capabilities remain unchanged
- **Immediate Effect**: Changes apply to new signups and renewals instantly
- **Easy Reset**: One-click reset to default pricing
- **Audit Trail**: All pricing changes logged in activity_logs
- **Protected Free Tier**: Free tier price locked at $0

## Database Schema

### PricingConfig Model

```prisma
model PricingConfig {
  id              String   @id @default(uuid())
  tier            String   @unique // free, starter, pro, business
  price           Float    // Monthly price in USD
  credits         Int      // Credits per month
  isActive        Boolean  @default(true)
  updatedBy       String?  // Admin who last updated
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
}
```

## Admin Interface

### Accessing Pricing Management

1. Log in as admin
2. Navigate to `/admin/pricing`
3. View current pricing for all tiers

### Adjusting Pricing

Each tier card shows:
- **Monthly Price**: Adjustable (except Free tier = $0)
- **Credits per Month**: Adjustable for all tiers
- **Price per Credit**: Automatically calculated
- **Last Updated**: Timestamp of last change

### Actions

**Save Changes**
- Updates all modified pricing
- Logs action in activity_logs
- Shows success/error message
- Refreshes pricing data

**Reset to Defaults**
- Deletes all custom pricing
- Returns to config/pricing.ts defaults
- Requires confirmation
- Logs reset action

## API Endpoints

### GET /api/admin/pricing

Fetch current pricing configuration.

**Authentication**: Admin only

**Response**:
```json
{
  "pricing": [
    {
      "id": "uuid",
      "tier": "starter",
      "price": 19,
      "credits": 100,
      "updatedAt": "2026-05-12T10:00:00Z",
      "isDefault": false
    }
  ]
}
```

If no custom pricing exists, returns default pricing with `isDefault: true`.

### POST /api/admin/pricing

Update pricing configuration.

**Authentication**: Admin only

**Request Body**:
```json
{
  "pricing": [
    {
      "tier": "starter",
      "price": 15,
      "credits": 100
    },
    {
      "tier": "pro",
      "price": 39,
      "credits": 300
    }
  ]
}
```

**Validation**:
- Valid tiers: `free`, `starter`, `pro`, `business`
- Price must be >= 0
- Credits must be >= 0
- Free tier price cannot be changed (always $0)

**Response**:
```json
{
  "success": true,
  "message": "Pricing updated successfully"
}
```

### DELETE /api/admin/pricing

Reset pricing to defaults.

**Authentication**: Admin only

**Response**:
```json
{
  "success": true,
  "message": "Pricing reset to defaults"
}
```

## Helper Functions

### lib/dynamic-pricing.ts

**getCurrentPricing()**
```typescript
// Returns current pricing (database or defaults)
const pricing = await getCurrentPricing();
// Returns: PricingPlan[]
```

**getPricingForTier(tier)**
```typescript
// Get pricing for specific tier
const proPricing = await getPricingForTier('pro');
// Returns: PricingPlan | undefined
```

**hasCustomPricing()**
```typescript
// Check if custom pricing is active
const isCustom = await hasCustomPricing();
// Returns: boolean
```

## How It Works

### Pricing Resolution Order

1. **Check Database**: Query `pricing_config` table for active pricing
2. **Fallback to Config**: If no database pricing, use `config/pricing.ts`
3. **Merge Data**: Combine database prices with config structure (features, limits)

### What Changes vs What Stays the Same

**Changes with Dynamic Pricing**:
- Monthly price (USD)
- Credits per month
- Price per credit ratio

**Always Stays the Same** (from config/pricing.ts):
- Plan features and capabilities
- Scheduling limits (10 for Starter, unlimited for Pro/Business)
- Credit rollover limits (50/150/300)
- Access to analytics, API, and other features
- Plan descriptions and marketing copy

## Usage Examples

### Example 1: Promotional Pricing

Run a 20% off promotion for Pro plan:

```typescript
// Original: $49/month, 300 credits
// Promotional: $39/month, 300 credits

// Admin updates via UI or API
POST /api/admin/pricing
{
  "pricing": [
    { "tier": "pro", "price": 39, "credits": 300 }
  ]
}
```

### Example 2: Increase Credits

Give more value by increasing credits:

```typescript
// Original: $19/month, 100 credits
// New: $19/month, 150 credits

POST /api/admin/pricing
{
  "pricing": [
    { "tier": "starter", "price": 19, "credits": 150 }
  ]
}
```

### Example 3: Beta Pricing

Test lower pricing during beta:

```typescript
// Set all plans to beta pricing
POST /api/admin/pricing
{
  "pricing": [
    { "tier": "starter", "price": 9, "credits": 100 },
    { "tier": "pro", "price": 29, "credits": 300 },
    { "tier": "business", "price": 69, "credits": 750 }
  ]
}

// Later, reset to defaults
DELETE /api/admin/pricing
```

## Frontend Integration

### Displaying Dynamic Pricing

Landing page and upgrade page should fetch dynamic pricing:

```typescript
import { getCurrentPricing } from '@/lib/dynamic-pricing';

export default async function PricingPage() {
  const pricing = await getCurrentPricing();
  
  return (
    <div>
      {pricing.map(plan => (
        <PricingCard key={plan.id} plan={plan} />
      ))}
    </div>
  );
}
```

### Client-Side Fetching

For client components:

```typescript
'use client';

const [pricing, setPricing] = useState([]);

useEffect(() => {
  fetch('/api/pricing') // Create this endpoint
    .then(res => res.json())
    .then(data => setPricing(data.pricing));
}, []);
```

## Best Practices

### Pricing Strategy

1. **Test Incrementally**: Change one tier at a time
2. **Monitor Conversions**: Track signup rates after changes
3. **Communicate Changes**: Notify existing users of pricing updates
4. **Grandfather Existing Users**: Keep current subscribers at their original price
5. **Document Reasons**: Add notes in admin comments for why pricing changed

### Technical Considerations

1. **Cache Invalidation**: Clear pricing cache after updates
2. **Database Transactions**: Use transactions for atomic updates
3. **Audit Trail**: Always log pricing changes
4. **Validation**: Validate pricing before saving
5. **Rollback Plan**: Keep ability to reset to defaults

### Security

1. **Admin Only**: Only admins can modify pricing
2. **Authentication**: Verify JWT tokens on all endpoints
3. **Authorization**: Check user role before allowing changes
4. **Input Validation**: Sanitize and validate all pricing inputs
5. **Rate Limiting**: Prevent abuse of pricing endpoints

## Troubleshooting

### Pricing Not Updating

1. Check database connection
2. Verify admin authentication
3. Check browser console for errors
4. Verify API endpoint is being called
5. Check activity_logs for errors

### Default Pricing Showing

If custom pricing isn't showing:
1. Verify `isActive = true` in database
2. Check `getCurrentPricing()` function
3. Verify database query is working
4. Check for caching issues

### Free Tier Price Changed

Free tier price should always be $0:
1. Check validation in POST endpoint
2. Verify frontend disables Free tier price input
3. Reset pricing to defaults if corrupted

## Migration Guide

### Adding Dynamic Pricing to Existing App

1. **Database Migration**:
```bash
npx prisma db push
npx prisma generate
```

2. **Create API Endpoints**:
- `/api/admin/pricing` (GET, POST, DELETE)

3. **Create Helper Functions**:
- `lib/dynamic-pricing.ts`

4. **Create Admin UI**:
- `/admin/pricing` page

5. **Update Frontend**:
- Landing page to use `getCurrentPricing()`
- Upgrade page to use `getCurrentPricing()`

6. **Test**:
- Verify default pricing works
- Test updating pricing
- Test reset functionality
- Verify frontend displays correctly

## Future Enhancements

### Planned Features

1. **Regional Pricing**: Different prices per country/region
2. **Currency Support**: Multi-currency pricing
3. **Scheduled Pricing**: Set future pricing changes
4. **A/B Testing**: Test multiple price points simultaneously
5. **Pricing History**: Track all historical pricing changes
6. **Bulk Operations**: Update multiple tiers at once
7. **Pricing Templates**: Save and reuse pricing configurations
8. **Approval Workflow**: Require approval for pricing changes

### API Enhancements

1. **Public Pricing Endpoint**: `/api/pricing` for frontend
2. **Pricing History**: `/api/admin/pricing/history`
3. **Pricing Analytics**: `/api/admin/pricing/analytics`
4. **Pricing Comparison**: Compare current vs default pricing

## Related Documentation

- [Admin Trials & Coupons](./admin-trials-and-coupons.md)
- [Subscription Flow](./subscription-flow-verification.md)
- [AGENTS.md](../AGENTS.md) - Business model and pricing strategy

---

**Last Updated**: May 12, 2026
**Version**: 1.0
**Status**: Production Ready
