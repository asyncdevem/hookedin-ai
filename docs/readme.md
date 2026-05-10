# HookedIn Documentation

## 📚 Documentation Index

- **[scheduling.md](./scheduling.md)** - Complete scheduling system documentation
- **[deployment.md](./deployment.md)** - Deployment guide for open-source and hosted models

## 🚀 Quick Start

### For Users
1. Visit the deployed app
2. Sign up and connect LinkedIn
3. Generate or format posts
4. Schedule posts using the calendar

### For Developers
1. Clone the repo
2. Copy `.env.example` to `.env.local`
3. Set up database and LinkedIn OAuth
4. Run `npm install && npm run dev`

## 🔧 Current Setup

### Scheduler Strategy: Balanced
- **Business hours (6 AM - 11 PM)**: Checks every minute
- **Night hours (11 PM - 6 AM)**: Checks every 5 minutes
- **Total**: ~25,000 calls/month
- **Cost**: Well within Vercel Hobby limits

### How It Works
1. GitHub Actions runs on schedule
2. Checks if any posts are due
3. If yes, processes them and posts to LinkedIn
4. Updates status in database

## 📊 Architecture

```
User schedules post → Database (pending)
                           ↓
GitHub Actions (every 1-5 min) → Check API
                           ↓
                    Posts due? → Yes → Process → LinkedIn API
                           ↓                          ↓
                          No                    Update status
                           ↓                          ↓
                         Skip                   (posted/failed)
```

## 🎯 Deployment Models

### Open Source (Self-Hosted)
- Deploy on your own Vercel/Railway
- Use your own LinkedIn OAuth app
- No usage limits
- Free (except infrastructure)

### Hosted SaaS (Future)
- We manage everything
- Credits-based pricing
- Multi-tenant
- Support included

## 🔑 Environment Variables

Required:
- `DATABASE_URL` - PostgreSQL connection
- `JWT_SECRET` - For authentication
- `ENCRYPTION_KEY` - For API key encryption
- `CRON_SECRET` - For scheduler security
- `LINKEDIN_CLIENT_ID` - OAuth
- `LINKEDIN_CLIENT_SECRET` - OAuth

Optional:
- `DEPLOYMENT_MODE` - OPEN_SOURCE or HOSTED
- `SCHEDULER_STRATEGY` - BALANCED (default)

## 📈 Scaling

### Current (0-100 users)
- Vercel Hobby plan
- GitHub Actions cron
- ~25,000 calls/month
- Cost: $0

### Future (100+ users)
- Vercel Pro plan
- Consider Trigger.dev
- Add Redis caching
- Multi-region deployment

## 🆘 Support

- GitHub Issues for bugs
- Discussions for questions
- Email for hosted customers

---

For detailed documentation, see individual files in this folder.
