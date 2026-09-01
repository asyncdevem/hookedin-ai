
# 🚀 **HookedIn Community & Engagement Features - Master Plan**

## **Executive Summary**

This document outlines the implementation plan for four major engagement features that will transform HookedIn from a solo content creation tool into a community-driven platform with viral growth mechanics and habit-forming elements.

**Features:**
1. **Multi-Period Pricing** ✅ - Monthly, quarterly, biannual, and annual billing options
2. **Smart Scheduling System** ✅ - Tier-based scheduling limits with tracking
3. **Streak Rewards System** - Gamified daily posting with credit rewards
4. **Referral Program** - Viral growth engine with passive earnings
5. **Community Feed** - Internal showcase gallery with Featured Post
6. **Accountability Pods** - Small groups for mutual encouragement
7. **Leaderboards** - Global rankings across all metrics
8. **Badge System** - Achievement recognition and status

**Implementation Strategy:** Phased rollout with dedicated Git branches for each feature to maintain clean version control and enable independent testing.

---

## 📋 **Feature Specifications**

### **1. Multi-Period Pricing** ✅ (IMPLEMENTED)

**Status:** Production Ready  
**Database:** Updated via Prisma MCP  
**Branch:** Merged to `main`

**Overview:**
Flexible billing periods (monthly, quarterly, biannual, annual) with flat per-month pricing to reduce churn and target users who struggle with consistency.

**Pricing Structure:**
| Tier | Monthly | Quarterly | Biannual | Annual | Credits/Mo | Scheduling |
|------|---------|-----------|----------|--------|------------|------------|
| Free | $0 | $0 | $0 | $0 | 10 | 10 posts |
| BYOK | $5 | $15 | $30 | $60 | Unlimited* | 50/month |
| Starter | $9 | $27 | $54 | $108 | 150 | 50/month |
| Pro | $19 | $57 | $114 | $228 | 300 | Unlimited |
| Business | $39 | $117 | $234 | $468 | 750 | Unlimited |

*BYOK = Bring Your Own (Gemini API) Key

**Key Features:**
- Flat per-month pricing (no confusing discounts)
- Credits distributed monthly (not upfront)
- BYOK tier for unlimited AI at $5/month
- User selects billing period during signup/upgrade

**Database Changes:**
- `pricing_config` table: Added `monthly_price`, `quarterly_price`, `biannual_price`, `annual_price`, `monthly_credits`
- `users` table: Added `billing_period` field

**Implementation:**
- ✅ Database schema updated via Prisma MCP
- ✅ Config file (`config/pricing.ts`) updated
- ✅ All pricing tiers populated
- ✅ Build completed successfully
- 🔄 Frontend pricing selector (pending)
- 🔄 Stripe integration for multi-period (pending)

---

### **2. Smart Scheduling System** ✅ (IMPLEMENTED)

**Status:** Database Ready  
**Database:** Updated via Prisma MCP

**Overview:**
Tier-based scheduling limits with monthly quotas, emphasizing scheduling as a core feature alongside AI generation.

**Scheduling Limits:**
| Tier | Scheduled Posts/Month | Reset | Tracking |
|------|----------------------|--------|----------|
| Free | 10 posts | Monthly | ✅ |
| BYOK | 50 posts | Monthly | ✅ |
| Starter | 50 posts | Monthly | ✅ |
| Pro | Unlimited (999999) | N/A | ✅ |
| Business | Unlimited (999999) | N/A | ✅ |

**Key Features:**
- Scheduling limits enforced per tier
- `scheduled_posts_count` tracks current month's usage
- Resets monthly with credit reset
- Unlimited = 999999 (no practical limit)

**Database Changes:**
- `users` table: Added `scheduling_limit`, `scheduled_posts_count`
- All existing users migrated with appropriate limits

**Implementation:**
- ✅ Database columns added
- ✅ Existing users updated with limits
- ✅ Prisma schema synchronized
- 🔄 Enforcement logic in `/api/schedule/create` (pending)
- 🔄 UI quota display (pending)
- 🔄 Monthly reset cron job (pending)

---

### **3. Streak Rewards System** 🔥

**Branch Name:** `feature/streak-rewards`

**Overview:**
Reward users for consistent daily posting with bonus credits and exclusive badges. Tier multipliers ensure Pro and Business users earn more.

**Core Mechanics:**
- Track daily posting activity (must publish to LinkedIn via HookedIn)
- Calculate current streak vs longest streak
- Award credits at milestones (3, 7, 14, 30, 60, 90, 180, 365 days)
- Tier multipliers: Free 1.0x, Starter 1.2x, Pro 1.5x, Business 2.0x
- Streak freezes for Pro+ (1 per month)
- Calendar heatmap visualization (GitHub-style)

**Credit Rewards:**
| Milestone | Base Credits | Free | Starter | Pro | Business |
|-----------|--------------|------|---------|-----|----------|
| 3 days    | 2            | 2    | 2       | 3   | 4        |
| 7 days    | 5            | 5    | 6       | 7   | 10       |
| 14 days   | 10           | 10   | 12      | 15  | 20       |
| 30 days   | 20           | 20   | 24      | 30  | 40       |
| 60 days   | 50           | 50   | 60      | 75  | 100      |
| 90 days   | 75           | 75   | 90      | 112 | 150      |
| 180 days  | 150          | 150  | 180     | 225 | 300      |
| 365 days  | 500          | 500  | 600     | 750 | 1000     |

**User Interface:**
- Streak widget in header (🔥 15 days)
- Full dashboard at `/dashboard/streaks`
- Calendar heatmap showing 365 days
- Progress bar to next milestone
- Leaderboard section (top streak holders)

**Database Tables:**
- `user_streaks` - Current/longest streak, freezes, stats
- `streak_activities` - Daily activity log with milestone tracking

**API Endpoints:**
- `GET /api/streaks/stats` - Get user's streak data
- `POST /api/streaks/freeze` - Activate streak freeze (Pro+)
- `GET /api/streaks/leaderboard` - Top streak holders

**Integration Points:**
- Triggered when post published (POST `/api/posts`)
- Daily cron job checks expiring streaks
- Awards badges at milestones

---

### **2. Referral Program** 💰

**Branch Name:** `feature/referral-program`

**Overview:**
Viral growth engine where users earn credits for inviting friends. Passive earnings continue as long as referrals remain active subscribers.

**Core Mechanics:**
- Each user gets unique referral code: `hookedin.com/ref/JOHN4K2L`
- Referral only activates when friend subscribes to PAID plan
- Instant bonus: Referrer +10 credits, Friend +5 credits
- Passive earnings: 10% of referral's monthly credit usage
- Passive cap: 100 credits/month (Free-Pro), 200 credits/month (Business)
- Milestone rewards at 10, 25, 50, 100+ referrals

**Referral Rewards:**
| Milestone | Reward                          | Type      |
|-----------|---------------------------------|-----------|
| 1         | 10 bonus credits                | Instant   |
| 3         | 30 bonus credits                | Instant   |
| 5         | 50 bonus credits                | Instant   |
| 10        | Free Starter Plan (1 month)     | Upgrade   |
| 25        | 200 bonus credits               | Instant   |
| 50        | Free Pro Plan (1 month)         | Upgrade   |
| 100       | Free Pro Plan (6 months)        | Upgrade   |
| 250+      | Revenue share program (10%)     | Recurring |

**Passive Earnings Example:**
- You refer Sarah
- Sarah is Pro user (300 credits/month)
- Sarah uses 200 credits this month
- You earn 20 credits (10% of 200)
- Repeats every month while Sarah stays active

**User Interface:**
- Referral dashboard at `/dashboard/referrals`
- Stats cards (total referrals, active, credits earned, passive this month)
- Referral list table (name, tier, status, earnings)
- Share modal with templates (Email, LinkedIn, Twitter, WhatsApp)
- QR code generator for in-person sharing
- Leaderboard (top referrers)

**Database Tables:**
- `referrals` - Referrer-referred relationship, status, credits earned
- `referral_earnings` - Monthly passive earnings log

**API Endpoints:**
- `GET /api/referrals/stats` - Dashboard data
- `GET /api/referrals/list` - List of referred users
- `GET /api/referrals/leaderboard` - Top referrers
- `POST /api/referrals/generate-code` - Create unique code

**Integration Points:**
- Signup flow checks for `ref=CODE` parameter
- Subscription upgrade triggers referral activation
- Monthly cron calculates passive earnings
- Credit deduction tracks referral activity

---

### **3. Community Feed** 🌟

**Branch Name:** `feature/community-feed`

**Overview:**
Internal showcase where users share their best posts, get peer validation through upvotes and feedback, and compete for Featured Post of the Week.

**Core Mechanics:**
- Users share posts from their drafts/published content
- Upvote system (like Product Hunt)
- Short feedback (max 500 characters, not threaded comments)
- Featured Post selected weekly (Monday)
- Discovery filters (niche, post type, time period)
- Sorting: Recent, Trending (time-decay), Top (most upvoted)

**Featured Post of the Week:**
- Algorithm runs every Monday at 12:00 AM UTC
- Scoring formula:
  - Upvotes: 40% weight
  - Feedback count: 30% weight
  - LinkedIn engagement: 20% weight (if URL provided)
  - Editorial pick: 10% weight
- Winner gets:
  - 50 bonus credits
  - "Featured Post" badge
  - Homepage banner spotlight
  - Email to all users
  - LinkedIn shoutout from HookedIn

**User Interface:**
- Community feed at `/dashboard/community`
- Featured Post banner (hero section)
- Post cards with upvote/feedback
- Filters and sorting controls
- Infinite scroll pagination
- Share modal to add post to community

**Database Tables:**
- `community_posts` - Shared posts with stats
- `community_upvotes` - User upvote records
- `community_feedback` - Short feedback entries

**API Endpoints:**
- `POST /api/community/share` - Share post to feed
- `GET /api/community/feed` - Get paginated feed
- `POST /api/community/upvote` - Toggle upvote
- `POST /api/community/feedback` - Submit feedback
- `GET /api/community/featured` - Get current Featured Post

**Integration Points:**
- Linked to existing `posts` table
- Triggers badge awards
- Updates leaderboard karma scores
- Notifications for upvotes/feedback

---

### **4. Accountability Pods** 🤝

**Branch Name:** `feature/accountability-pods`

**Overview:**
Small groups (3-5 members) who commit to posting frequency goals, use structured check-ins to track progress, and basic text chat for mutual encouragement.

**Core Mechanics:**
- Pod creation: Manual (invite friends) or Auto-matching (algorithm)
- Structured check-ins: "Did you post today?" (Yes/No + optional notes)
- Basic text chat (polling-based, 5-second refresh)
- Group posting goal (e.g., "3 posts/week")
- Pod dashboard shows collective progress
- Auto-disband if <2 active members for 30 days

**Matching Algorithm:**
Matches users based on:
- Niche similarity (40% weight)
- Posting goal similarity (30% weight)
- Timezone proximity (20% weight)
- Experience level/tier (10% weight)

**Daily Check-In System:**
- Automated daily prompt at 9 AM user's timezone
- Quick buttons: ✅ Posted | ❌ Didn't Post
- Optional notes field
- Shows up in pod dashboard
- Celebration when all members check in

**User Interface:**
- Pods list at `/dashboard/pods`
- Pod dashboard at `/dashboard/pods/[podId]`
- Left sidebar: Members with streak status + check-in widget
- Right section: Chat with message list + input
- Stats cards (weekly progress, group streak)
- Create/join pod modals

**Database Tables:**
- `accountability_pods` - Pod settings and metadata
- `pod_members` - Membership records
- `pod_messages` - Chat messages (text, system, celebration)
- `pod_check_ins` - Daily check-in records

**API Endpoints:**
- `POST /api/pods/create` - Create new pod
- `POST /api/pods/join` - Join existing pod
- `POST /api/pods/leave` - Leave pod
- `POST /api/pods/match-me` - Enter matching queue
- `GET /api/pods/my-pods` - List user's pods
- `GET /api/pods/[podId]/messages` - Get messages
- `POST /api/pods/[podId]/messages` - Send message
- `POST /api/pods/check-in` - Submit check-in
- `GET /api/pods/[podId]/stats` - Pod statistics

**Integration Points:**
- Post publishing auto-completes check-in
- Triggers group achievements
- Awards badges for pod milestones
- Notifications for new messages

---

### **5. Leaderboards** 🏆

**Branch Name:** `feature/leaderboards`

**Overview:**
Global rankings across multiple metrics to drive competition and showcase top performers. Rankings update hourly via cron job.

**Leaderboard Types:**

**A. Streak Leaderboard**
- Ranks by current streak length
- Tiebreaker: longest_streak all-time
- Filter by niche

**B. Community Leaderboard**
- Points system:
  - Upvote received: +5 points
  - Feedback received: +3 points
  - Featured Post: +50 points
  - Post shared: +1 point
- Filter by time period (week, month, all-time)

**C. Referral Leaderboard**
- Ranks by total active referrals
- Weighted by referral quality (Pro/Business worth more)

**D. Overall Leaderboard (Karma Score)**
- Composite score across all activities:
  - Streak days: 2 points each
  - Community upvotes: 5 points each
  - Active referrals: 10 points each
  - Posts published: 1 point each
  - Featured posts: 50 points each

**Rank Tiers:**
- **Top 1-10**: Elite 👑 (Gold styling)
- **Top 11-50**: Champion 💎 (Blue styling)
- **Top 51-100**: Expert 🔥 (Orange styling)
- **Top 101-500**: Rising Star ⚡ (Yellow styling)
- **501+**: Contributor ⭐ (Gray styling)

**User Interface:**
- Leaderboards page at `/dashboard/leaderboards`
- Tabs: Overall | Streaks | Community | Referrals
- "Your Rankings" card at top
- Filters: Niche, time period, tier
- Podium display for top 3
- User's position always highlighted
- "Biggest Climbers This Week" section

**Database:**
- Pre-calculated rankings cached in `leaderboard_cache` table
- Updated hourly via cron job

**API Endpoints:**
- `GET /api/leaderboards/streaks` - Streak rankings
- `GET /api/leaderboards/community` - Community rankings
- `GET /api/leaderboards/referrals` - Referral rankings
- `GET /api/leaderboards/combined` - Overall karma rankings
- `GET /api/leaderboards/my-rank` - User's ranks across all boards

**Integration Points:**
- Updates triggered by all major actions
- Rankings recalculated hourly
- Sends notifications for rank milestones

---

### **6. Badge System** 🎖️

**Branch Name:** `feature/badges`

**Overview:**
Achievement recognition system with 45+ badges across categories. Users can pin up to 3 badges to their profile.

**Badge Categories:**

**A. Streak Badges**
- 🔥 Ignited (3 days)
- ⚡ Charged (7 days)
- 🏆 Champion (30 days)
- 💎 Diamond (90 days)
- 🌟 Legend (365 days)

**B. Community Badges**
- 🌱 First Share (1st post shared)
- 🔥 Popular Post (50+ upvotes)
- ⭐ Featured Post (won Featured Post)
- 💎 Top Contributor (Top 10 on leaderboard)

**C. Referral Badges**
- 🌱 Starter (1 referral)
- 🌳 Connector (5 referrals)
- ⭐ Influencer (10 referrals)
- 🚀 Ambassador (25 referrals)
- 👑 Icon (100 referrals)

**D. Achievement Badges**
- 🎯 First Post (1st post created)
- ✍️ Prolific Creator (100 posts)
- 🤝 Pod Member (joined pod)
- 🏆 Pod Champion (pod achieved 100% goal)

**Badge Rarity:**
- **Common**: Easy to earn (green border)
- **Rare**: Moderate effort (blue border)
- **Epic**: Significant achievement (purple border)
- **Legendary**: Elite status (gold border)

**User Interface:**
- Badge collection at `/dashboard/badges`
- Badge showcase in header (3 pinned badges)
- Badge unlock modal (animated celebration)
- Progress bars for unearned badges
- Filter by category and rarity
- Shareable badge graphics (1080x1080 for LinkedIn)

**Database Tables:**
- `badges` - Badge definitions (seeded)
- `user_badges` - User's earned badges

**API Endpoints:**
- `GET /api/badges/my-badges` - User's earned badges
- `POST /api/badges/pin` - Pin badge to profile
- `GET /api/badges/available` - All badges with progress

**Integration Points:**
- Checked after every major action
- Awards triggered by milestones
- Notifications on unlock
- Displayed throughout app

---

## 🗓️ **Phased Implementation Plan**

### **Phase 0: Multi-Period Pricing & Scheduling** ✅ (COMPLETED)
**Branch:** Merged to `main`  
**Completed:** September 1, 2026

**Completed Tasks:**
1. ✅ Database schema updated via Prisma MCP
   - Added multi-period pricing columns to `pricing_config`
   - Added `billing_period`, `scheduling_limit`, `scheduled_posts_count` to `users`
2. ✅ All pricing tiers created with new structure
3. ✅ BYOK tier added ($5/month unlimited AI)
4. ✅ Existing users migrated with scheduling limits
5. ✅ Prisma schema synchronized
6. ✅ TypeScript config updated (`config/pricing.ts`)
7. ✅ Build completed successfully

**Deliverables:**
- ✅ Database ready for multi-period billing
- ✅ Scheduling limits enforced at database level
- ✅ All code files updated with new pricing structure
- ✅ Documentation updated (pricing-strategy.md, pricing-summary.md)

**Pending:**
- Frontend billing period selector UI
- Stripe integration for multi-period subscriptions
- Scheduling limit enforcement middleware
- Monthly reset cron job for `scheduled_posts_count`

---

### **Phase 1: Foundation (Week 1-2)**
**Branch:** `feature/engagement-database`

**Tasks:**
1. Database schema design and migration
2. Create all tables with indexes and constraints
3. Seed initial badge definitions
4. Update Prisma schema and regenerate client
5. Create base utility files (`lib/streaks.ts`, `lib/referrals.ts`, etc.)

**Deliverables:**
- All database tables created
- Prisma schema updated
- Base library files with type definitions

---

### **Phase 2: Streak Rewards (Week 3-4)**
**Branch:** `feature/streak-rewards`

**Tasks:**
1. **Backend Logic:**
   - Implement `lib/streaks.ts` (streak calculation, milestone detection)
   - Create daily cron job for streak expiry checking
   - Integrate with post publishing endpoint

2. **API Endpoints:**
   - `GET /api/streaks/stats`
   - `POST /api/streaks/freeze`
   - `GET /api/streaks/leaderboard`

3. **Frontend UI:**
   - `components/StreakWidget.tsx` (header widget)
   - `components/StreakCalendar.tsx` (calendar heatmap)
   - `app/dashboard/streaks/page.tsx` (full dashboard)
   - Milestone notifications

4. **Testing & Polish:**
   - Manual testing of streak calculation
   - Test tier multipliers
   - Test freeze functionality for Pro users

**Deliverables:**
- Fully functional streak tracking system
- Visible in header and dashboard
- Credits awarded automatically at milestones

---

### **Phase 3: Referral Program (Week 5-6)**
**Branch:** `feature/referral-program`

**Tasks:**
1. **Backend Logic:**
   - Implement `lib/referrals.ts` (code generation, tracking, earnings)
   - Create monthly cron for passive earnings calculation
   - Integrate with signup and subscription flows

2. **API Endpoints:**
   - `GET /api/referrals/stats`
   - `GET /api/referrals/list`
   - `GET /api/referrals/leaderboard`
   - `POST /api/referrals/generate-code`

3. **Frontend UI:**
   - `app/dashboard/referrals/page.tsx` (main dashboard)
   - `components/ReferralShareModal.tsx` (sharing interface)
   - Pre-built templates for all channels
   - QR code generator
   - Leaderboard section

4. **Testing & Polish:**
   - End-to-end referral flow testing
   - Test passive earnings calculation
   - Test milestone detection

**Deliverables:**
- Referral codes generated for all users
- Sharing interface with templates
- Passive earnings calculated monthly
- Milestone rewards automated

---

### **Phase 4: Badge System (Week 7)**
**Branch:** `feature/badges`

**Tasks:**
1. **Backend Logic:**
   - Implement `lib/badges.ts` (badge awarding logic)
   - Create badge checking function (called after major actions)
   - Seed all badge definitions

2. **API Endpoints:**
   - `GET /api/badges/my-badges`
   - `POST /api/badges/pin`
   - `GET /api/badges/available`

3. **Frontend UI:**
   - `app/dashboard/badges/page.tsx` (collection page)
   - `components/BadgeShowcase.tsx` (header display)
   - `components/BadgeUnlockModal.tsx` (celebration modal)
   - `components/BadgeCard.tsx` (individual badge)

4. **Testing & Polish:**
   - Test badge awarding triggers
   - Test pinning functionality
   - Test unlock animations

**Deliverables:**
- 45+ badge definitions seeded
- Badge awarding automated
- Collection page with progress tracking
- Badges displayed in profile

---

### **Phase 5: Leaderboards (Week 8)**
**Branch:** `feature/leaderboards`

**Tasks:**
1. **Backend Logic:**
   - Implement `lib/leaderboards.ts` (ranking algorithms)
   - Create hourly cron for rank updates
   - Implement caching strategy

2. **API Endpoints:**
   - `GET /api/leaderboards/streaks`
   - `GET /api/leaderboards/community`
   - `GET /api/leaderboards/referrals`
   - `GET /api/leaderboards/combined`
   - `GET /api/leaderboards/my-rank`

3. **Frontend UI:**
   - `app/dashboard/leaderboards/page.tsx` (main page)
   - `components/LeaderboardCard.tsx` (reusable card)
   - `components/LeaderboardWidget.tsx` (dashboard widget)
   - Filtering and sorting controls

4. **Testing & Polish:**
   - Test ranking calculations
   - Test pagination and infinite scroll
   - Test filtering combinations

**Deliverables:**
- All 4 leaderboard types functional
- Rankings update hourly
- User's rank always visible
- Filtering and sorting working

---

### **Phase 6: Community Feed (Week 9-10)**
**Branch:** `feature/community-feed`

**Tasks:**
1. **Backend Logic:**
   - Implement `lib/community.ts` (feed logic, trending algorithm)
   - Create Featured Post selection cron (weekly)
   - Implement upvote and feedback systems

2. **API Endpoints:**
   - `POST /api/community/share`
   - `GET /api/community/feed`
   - `POST /api/community/upvote`
   - `POST /api/community/feedback`
   - `GET /api/community/featured`

3. **Frontend UI:**
   - `app/dashboard/community/page.tsx` (main feed)
   - `components/CommunityPostCard.tsx` (post card)
   - `components/SharePostModal.tsx` (share interface)
   - `components/FeaturedPostBanner.tsx` (hero section)
   - `components/FeedbackList.tsx` (feedback display)

4. **Testing & Polish:**
   - Test feed pagination
   - Test upvoting and feedback
   - Test trending algorithm
   - Test Featured Post selection

**Deliverables:**
- Community feed fully functional
- Upvoting and feedback working
- Featured Post selected weekly
- Discovery filters and sorting

---

### **Phase 7: Accountability Pods (Week 11-12)**
**Branch:** `feature/accountability-pods`

**Tasks:**
1. **Backend Logic:**
   - Implement `lib/pods.ts` (pod management, matching algorithm)
   - Create daily check-in prompt cron
   - Implement chat message polling

2. **API Endpoints:**
   - `POST /api/pods/create`
   - `POST /api/pods/join`
   - `POST /api/pods/leave`
   - `POST /api/pods/match-me`
   - `GET /api/pods/my-pods`
   - `GET /api/pods/[podId]/messages`
   - `POST /api/pods/[podId]/messages`
   - `POST /api/pods/check-in`
   - `GET /api/pods/[podId]/stats`

3. **Frontend UI:**
   - `app/dashboard/pods/page.tsx` (pods list)
   - `app/dashboard/pods/[podId]/page.tsx` (pod dashboard)
   - `components/PodMemberCard.tsx` (member display)
   - `components/PodChat.tsx` (chat interface with polling)
   - `components/PodCheckInWidget.tsx` (check-in interface)
   - `components/PodStatsCard.tsx` (stats display)

4. **Testing & Polish:**
   - Test pod creation and joining
   - Test matching algorithm
   - Test chat polling (messages update within 5 seconds)
   - Test check-in system

**Deliverables:**
- Pod creation and matching working
- Chat functional with polling
- Check-ins tracked and displayed
- Pod stats calculated correctly

---

### **Phase 8: Integration & Polish (Week 13)**
**Branch:** `feature/engagement-integration`

**Tasks:**
1. **Cross-Feature Wiring:**
   - Connect post publishing to streaks, badges, pods
   - Connect credit deduction to referral passive earnings
   - Connect community upvotes to leaderboards
   - Connect pod check-ins to group achievements

2. **UI Integration:**
   - Update Header with streak widget, badges, notifications
   - Update Sidebar with new navigation links
   - Add notification system for all features
   - Ensure consistent styling across all pages

3. **Admin Tools:**
   - Admin engagement dashboard (`app/admin/engagement/page.tsx`)
   - Badge management interface
   - Featured Post override tool
   - Pod management interface

4. **Documentation:**
   - User-facing help docs
   - In-app tooltips and onboarding tours
   - API documentation
   - Admin user guide

5. **Performance Optimization:**
   - Add caching for leaderboards and featured posts
   - Optimize database queries
   - Add loading states and skeleton screens
   - Implement error handling

**Deliverables:**
- All features integrated and working together
- Admin tools functional
- Documentation complete
- Performance optimized

---

### **Phase 9: Beta Testing & Launch (Week 14-15)**
**Branch:** `feature/engagement-beta`

**Tasks:**
1. **Beta Testing:**
   - Enable for 50-100 beta users
   - Gather feedback via surveys
   - Monitor error logs and performance
   - Fix critical bugs

2. **Marketing Preparation:**
   - Create announcement blog posts
   - Prepare email campaigns
   - Design social media graphics
   - Record feature demo videos

3. **Gradual Rollout:**
   - Week 1: Pro+ users
   - Week 2: All paid users
   - Week 3: Free users (with limitations)

4. **Post-Launch:**
   - Monitor key metrics (DAU, engagement, retention)
   - A/B test UI variations
   - Optimize algorithms based on data
   - Iterate based on user feedback

**Deliverables:**
- Features tested and stable
- Marketing materials ready
- Gradual rollout complete
- Metrics being tracked

---

## 📊 **Success Metrics**

### **Primary KPIs:**
- **Retention Rate**: 7-day and 30-day retention (target: +25% increase)
- **Daily Active Users**: % of users active daily (target: 40%)
- **Referral Conversion**: Signup-to-paid conversion (target: 15%)
- **Streak Participation**: % users with 7+ day streaks (target: 20%)

### **Feature-Specific Metrics:**
- **Streaks**: Average streak length, milestone completion rate
- **Referrals**: Average referrals per user, passive earnings paid
- **Community**: Posts shared per week, upvote rate, featured post engagement
- **Pods**: Active pods after 30 days (target: 60%), messages per pod
- **Leaderboards**: % users checking leaderboards weekly
- **Badges**: Average badges per user, unlock rate

### **Business Impact:**
- **MRR Growth**: Increase from upgraded users
- **CLV Increase**: Better retention = higher lifetime value
- **CPA Decrease**: Referrals reduce acquisition costs

---

## 🔐 **Security Considerations**

1. **Rate Limiting:**
   - Limit upvotes (10 per minute)
   - Limit messages (20 per minute)
   - Limit referral code generation (1 per hour)

2. **Fraud Prevention:**
   - Detect self-referrals (IP/device fingerprinting)
   - Prevent spam in community feed (content moderation)
   - Validate streak activities (must be actual posts)

3. **Privacy:**
   - Users can opt-out of leaderboards
   - Anonymous mode available
   - GDPR compliance for user data

4. **Data Integrity:**
   - Use database transactions for credit awards
   - Validate all inputs with Zod schemas
   - Prevent duplicate upvotes/check-ins

---

## 🛠️ **Git Branch Strategy**

### **Branch Naming Convention:**
- `feature/engagement-database` - Database foundation
- `feature/streak-rewards` - Streak system
- `feature/referral-program` - Referral system
- `feature/badges` - Badge system
- `feature/leaderboards` - Leaderboards
- `feature/community-feed` - Community feed
- `feature/accountability-pods` - Pods system
- `feature/engagement-integration` - Integration layer
- `feature/engagement-beta` - Beta testing

### **Merge Strategy:**
1. Create feature branch from `main`
2. Implement and test feature
3. Create PR with detailed description
4. Code review and approval
5. Merge to `main` via squash merge
6. Delete feature branch
7. Tag release: `v1.x-engagement-[feature-name]`

### **Commit Message Format:**
```
[FEATURE] Brief description

- Bullet point changes
- Another change
- Fix or improvement

Related to: #issue-number
```

---

## 📝 **Migration & Rollback Plan**

### **Data Migration:**
- Generate referral codes for all existing users
- Initialize streak tracking (grant credit for recent activity)
- Calculate initial karma scores
- Pre-calculate leaderboard positions

### **Rollback Procedures:**
- Each phase can be rolled back independently
- Database migrations have down migrations
- Feature flags allow disabling features without deployment

### **Communication:**
- Email announcements before each phase
- In-app banners for new features
- Blog posts explaining features
- Onboarding tours for existing users

---

## 🎯 **Next Steps**

1. **Review and Approve** this master plan
2. **Create `feature/engagement-database` branch** and begin Phase 1
3. **Set up project tracking** (GitHub Projects, Jira, or Trello)
4. **Schedule bi-weekly reviews** to assess progress
5. **Prepare beta user list** for Phase 9 testing

---

**Document Version:** 1.0  
**Last Updated:** January 2025  
**Status:** Planning Complete, Awaiting Approval  
**Next Action:** Begin Phase 1 Implementation
