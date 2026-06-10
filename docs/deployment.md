# HookedIn Deployment Guide

## 🎯 Deployment Models

HookedIn supports two deployment models:

### 1. **Open Source (Self-Hosted)** 🆓
- Deploy on your own infrastructure
- Use your own LinkedIn OAuth app
- No usage limits
- Full control over data
- Free (except infrastructure costs)

### 2. **Hosted SaaS** 💰
- We manage everything
- Shared infrastructure
- Credits-based pricing
- Multi-tenant architecture
- Support included

---

## 🚀 Quick Start: Open Source Deployment

### **Prerequisites:**
- Node.js 18+ installed
- PostgreSQL database
- GitHub account (for free cron)
- LinkedIn Developer account

### **Step 1: Clone & Install**

```bash
git clone https://github.com/YOUR_USERNAME/hookedin.git
cd hookedin
npm install
```

### **Step 2: Configure Environment**

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Edit `.env.local`:

```env
# Database (get from Prisma, Supabase, or your own PostgreSQL)
DATABASE_URL=postgresql://user:password@host:5432/hookedin

# Generate secrets
JWT_SECRET=$(openssl rand -base64 32)
ENCRYPTION_KEY=$(openssl rand -base64 32)
CRON_SECRET=$(openssl rand -base64 32)

# LinkedIn OAuth (create app at https://www.linkedin.com/developers/)
LINKEDIN_CLIENT_ID=your-client-id
LINKEDIN_CLIENT_SECRET=your-client-secret
LINKEDIN_REDIRECT_URI=https://your-domain.com/api/auth/linkedin/callback

# Deployment Configuration
DEPLOYMENT_MODE=OPEN_SOURCE
SCHEDULER_STRATEGY=BALANCED  # or AGGRESSIVE or CONSERVATIVE

# App URL
NEXT_PUBLIC_APP_URL=https://your-domain.com
```

### **Step 3: Set Up Database**

```bash
npx prisma migrate deploy
npx prisma generate
```

### **Step 4: Deploy to Vercel**

```bash
npm install -g vercel
vercel login
vercel --prod
```

Add environment variables in Vercel Dashboard.

### **Step 5: Set Up GitHub Actions Cron**

1. Go to your GitHub repo → **Settings** → **Secrets**
2. Add secrets:
   - `APP_URL`: Your Vercel URL
   - `CRON_SECRET`: From your `.env.local`

3. Choose a scheduler strategy:
   - **Balanced** (default): Already enabled
   - **Aggressive**: Rename `scheduler-aggressive.yml.disabled` → `scheduler-aggressive.yml`
   - **Conservative**: Rename `scheduler-conservative.yml.disabled` → `scheduler-conservative.yml`

4. Disable other strategies to avoid conflicts

### **Step 6: Test**

1. Visit your deployed app
2. Sign up and connect LinkedIn
3. Schedule a test post for 2 minutes from now
4. Check GitHub Actions tab to see cron running
5. Verify post publishes to LinkedIn

---

## 📊 Scheduler Strategies Comparison

| Strategy | Business Hours | Night Hours | Calls/Month | Cost | Best For |
|----------|----------------|-------------|-------------|------|----------|
| **Aggressive** | Every 1 min | Every 5 min | ~25,000 | Higher | Best UX, more users |
| **Balanced** ⭐ | Every 2 min | Every 10 min | ~15,000 | Medium | Recommended |
| **Conservative** | Every 5 min | Every 15 min | ~5,000 | Lower | Starting out |

### **When to Use Each:**

**Aggressive:**
- You have 100+ active users
- Users expect instant publishing
- You're on Vercel Pro or higher
- Cost is not a concern

**Balanced (Recommended):**
- You have 10-100 users
- Good balance of UX and cost
- On Vercel Hobby plan
- Starting to grow

**Conservative:**
- You have <10 users
- Just testing the platform
- Want minimal costs
- Users can wait 5-15 minutes

---

## 🏢 Hosted SaaS Deployment

### **Architecture:**

```
┌─────────────────────────────────────────────────┐
│                  Load Balancer                   │
└─────────────────────────────────────────────────┘
                       │
        ┌──────────────┼──────────────┐
        │              │              │
   ┌────▼────┐   ┌────▼────┐   ┌────▼────┐
   │ Web App │   │ Web App │   │ Web App │
   │ (Vercel)│   │ (Vercel)│   │ (Vercel)│
   └────┬────┘   └────┬────┘   └────┬────┘
        │              │              │
        └──────────────┼──────────────┘
                       │
        ┌──────────────▼──────────────┐
        │   PostgreSQL (Multi-tenant)  │
        │   - User data partitioned    │
        │   - Row-level security       │
        └──────────────┬──────────────┘
                       │
        ┌──────────────▼──────────────┐
        │   Trigger.dev (Scheduler)    │
        │   - Guaranteed execution     │
        │   - Retry logic              │
        │   - Monitoring               │
        └─────────────────────────────┘
```

### **Environment Configuration:**

```env
DEPLOYMENT_MODE=HOSTED
SCHEDULER_STRATEGY=BALANCED

# Multi-tenant features
ENABLE_MULTI_TENANT=true
ENABLE_PRIORITY_QUEUE=true
ENABLE_BATCH_PROCESSING=true

# Stripe for payments
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...

# Limits
MAX_POSTS_PER_USER=100
MAX_POSTS_PER_DAY=10
MAX_CONCURRENT_PROCESSING=20
```

### **Database Schema Changes:**

For multi-tenancy, add:

```prisma
model Tenant {
  id              String   @id @default(uuid())
  name            String
  plan            String   // free, starter, pro, business
  creditsTotal    Int      @default(0)
  creditsUsed     Int      @default(0)
  creditsResetAt  DateTime
  isActive        Boolean  @default(true)
  createdAt       DateTime @default(now())
  
  users           User[]
}

model User {
  // ... existing fields
  tenantId        String?
  tenant          Tenant?  @relation(...)
}
```

---

## 💰 Pricing Plans

### **Open Source (Self-Hosted)**

**Cost:** Infrastructure only
- Vercel Hobby: $0/month (100 GB-Hrs)
- Vercel Pro: $20/month (1000 GB-Hrs)
- Database: $0-25/month (Prisma, Supabase, etc.)

**Total:** $0-45/month for unlimited users

### **Hosted SaaS**

| Plan | Price | Credits | Users | Support |
|------|-------|---------|-------|---------|
| **Free** | $0 | 10 | 1 | Community |
| **Starter** | $19 | 100 | 1 | Email |
| **Pro** | $49 | 300 | 1 | Priority |
| **Business** | $99 | 750 | 1 | Dedicated |
| **Team** | $149 | 1000 | 5 | Dedicated |
| **Enterprise** | Custom | Custom | Unlimited | 24/7 |

**Add-ons:**
- Extra 100 credits: $10
- Additional team member: $20/month
- White-label: $499/month

---

## 🔧 Configuration Options

### **Scheduler Strategy**

Change in `.env`:
```env
SCHEDULER_STRATEGY=BALANCED
```

Or via environment variable in Vercel Dashboard.

### **Feature Flags**

```env
# Enable/disable features
ENABLE_MULTI_TENANT=false
ENABLE_PRIORITY_QUEUE=false
ENABLE_BATCH_PROCESSING=true
ENABLE_ANALYTICS=true
```

### **Custom Time Slots**

Edit `config/scheduler.config.ts`:

```typescript
businessHours: {
  start: 8,  // 8 AM
  end: 20,   // 8 PM
  intervalMinutes: 3, // Every 3 minutes
}
```

---

## 📈 Scaling Guide

### **Phase 1: 0-100 Users**
- **Strategy:** Conservative or Balanced
- **Infrastructure:** Vercel Hobby + Prisma free tier
- **Cost:** $0-5/month
- **Scheduler:** GitHub Actions

### **Phase 2: 100-1,000 Users**
- **Strategy:** Balanced or Aggressive
- **Infrastructure:** Vercel Pro + Prisma Accelerate
- **Cost:** $20-50/month
- **Scheduler:** GitHub Actions or Trigger.dev free tier

### **Phase 3: 1,000-10,000 Users**
- **Strategy:** Aggressive
- **Infrastructure:** Vercel Pro + Dedicated database
- **Cost:** $100-300/month
- **Scheduler:** Trigger.dev paid tier
- **Add:** Redis for caching, BullMQ for queues

### **Phase 4: 10,000+ Users**
- **Strategy:** Custom (multiple schedulers)
- **Infrastructure:** Multi-region deployment
- **Cost:** $500-2,000/month
- **Scheduler:** Trigger.dev Enterprise or Temporal
- **Add:** Load balancers, CDN, monitoring

---

## 🔍 Monitoring

### **GitHub Actions**
- Go to Actions tab
- See all cron executions
- Check success/failure rates

### **Vercel Logs**
- Dashboard → Logs
- Search for `[Scheduler]`
- Monitor function execution time

### **Admin Dashboard**
- `/admin/scheduler`
- Real-time statistics
- Manual trigger button

### **Database Queries**

```sql
-- Check scheduler runs
SELECT * FROM activity_logs 
WHERE action = 'SCHEDULER_RUN' 
ORDER BY created_at DESC 
LIMIT 10;

-- Check pending posts
SELECT COUNT(*) FROM scheduled_posts 
WHERE status = 'pending' 
AND scheduled_for <= NOW();

-- Check success rate
SELECT 
  status,
  COUNT(*) as count,
  ROUND(COUNT(*) * 100.0 / SUM(COUNT(*)) OVER(), 2) as percentage
FROM scheduled_posts
GROUP BY status;
```

---

## 🆘 Troubleshooting

### **Posts Not Publishing**

1. **Check GitHub Actions:**
   - Actions tab → See if cron is running
   - Check for errors in logs

2. **Check API Endpoint:**
   ```bash
   curl -X POST https://hookedinai.zeppelinlabs.digital/api/schedule/process \
     -H "Authorization: Bearer YOUR_CRON_SECRET"
   ```

3. **Check Database:**
   - Are posts in `pending` status?
   - Is `scheduled_for` in the past?

4. **Check LinkedIn Connection:**
   - User must have LinkedIn connected
   - Token must not be expired

### **High Costs**

1. **Switch to Conservative strategy**
2. **Enable "check first" optimization**
3. **Reduce business hours window**
4. **Upgrade to Vercel Pro** (better value at scale)

### **Slow Performance**

1. **Add database indexes:**
   ```sql
   CREATE INDEX idx_scheduled_posts_status_time 
   ON scheduled_posts(status, scheduled_for);
   ```

2. **Enable caching:**
   ```typescript
   export const revalidate = 60;
   ```

3. **Use Edge functions:**
   ```typescript
   export const runtime = 'edge';
   ```

---

## 📚 Additional Resources

- **Documentation:** `/SCHEDULING.md`
- **API Reference:** `/API.md`
- **Contributing:** `/CONTRIBUTING.md`
- **License:** `/LICENSE`

---

## 🤝 Support

### **Open Source:**
- GitHub Issues
- Community Discord
- Stack Overflow tag: `hookedin`

### **Hosted SaaS:**
- Email: support@hookedin.com
- Live chat (Pro+)
- Phone support (Enterprise)

---

**Last Updated:** May 11, 2026
**Version:** 1.0
