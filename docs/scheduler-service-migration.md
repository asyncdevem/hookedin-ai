# Migration to Standalone Scheduler Service

## Overview

HookedIn now uses a **standalone Node.js scheduler service** instead of GitHub Actions for processing scheduled posts.

## Deployment Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    GitHub Repository                     │
│                                                          │
│  ├── Main App (Next.js)  ────────► Vercel              │
│  │   - Frontend UI                                      │
│  │   - API Routes                                       │
│  │   - Authentication                                   │
│  │                                                      │
│  └── scheduler-service/  ────────► Ubuntu Server       │
│      - Background scheduler         178.128.49.219     │
│      - LinkedIn posting                                 │
│      - Token refresh                                    │
│                                                          │
│            │                              │              │
│            └──────── PostgreSQL ──────────┘              │
│                   (Shared Database)                      │
└─────────────────────────────────────────────────────────┘
```

### Frontend & API: Vercel
- **URL**: https://hookedinai.zeppelinlabs.digital
- **Deploys**: Automatically on push to main
- **Handles**: UI, Auth, User Management, Post Creation

### Scheduler Service: Ubuntu Server
- **URL**: api.hookedin.zeppelinlabs.digital (internal)
- **IP**: 178.128.49.219
- **Deploys**: Automatically via GitHub Actions
- **Handles**: Scheduled post processing only

### Database: PostgreSQL
- Shared between both services
- Single source of truth

## What Changed

### Removed
- ❌ `.github/workflows/scheduler.yml` - GitHub Actions workflow
- ❌ Dependency on public GitHub repository
- ❌ Need for GitHub secrets (APP_URL, CRON_SECRET)

### Added
- ✅ `scheduler-service/` - Standalone Node.js service
- ✅ Independent scheduling service
- ✅ PM2 configuration for production
- ✅ Docker support
- ✅ Comprehensive deployment docs

### Unchanged
- ✅ Database schema (no migration needed)
- ✅ Main Next.js app functionality
- ✅ LinkedIn API integration
- ✅ Post scheduling UI
- ✅ Media upload features
- ✅ Organization page support

## Architecture

### Before (GitHub Actions)
```
User schedules post → Database → GitHub Actions (every minute) → Process posts → LinkedIn API
```

**Issues:**
- Required public repo OR GitHub Actions minutes
- Limited to GitHub's infrastructure
- No direct log access
- Can't run if repo is private without paying

### After (Standalone Service)
```
User schedules post → Database → Scheduler Service (your server) → Process posts → LinkedIn API
```

**Benefits:**
- Works with private repos
- Run on any server
- Direct log access
- Full control over execution
- No GitHub dependency

## Migration Steps

### Step 1: Deploy Scheduler Service

See `scheduler-service/README.md` for detailed instructions.

**Quick version:**
```bash
cd scheduler-service
npm install
./setup-prisma.sh
npx prisma generate
npm run build

# Copy and configure environment
cp .env.example .env
nano .env  # Add DATABASE_URL

# Test
npm run scheduler:test

# Deploy with PM2
npm install -g pm2
pm2 start pm2.config.js
pm2 save
pm2 startup
```

### Step 2: Verify Service is Running

```bash
# Check status
pm2 status

# View logs
pm2 logs hookedin-scheduler

# Should see: "[INFO] HookedIn Scheduler is running"
```

### Step 3: Remove GitHub Actions (Optional)

The workflow file has already been deleted from the repo. If you had GitHub secrets configured:

1. Go to GitHub repo → Settings → Secrets
2. Remove `CRON_SECRET` (no longer needed)
3. Keep `APP_URL` if used elsewhere

### Step 4: Test Scheduled Post

1. Create a test post in the main app
2. Schedule it for 2 minutes from now
3. Wait and check:
   - Scheduler service logs: `pm2 logs hookedin-scheduler`
   - Database: Post status should change from `pending` to `posted`
   - LinkedIn: Post should appear on your profile

### Step 5: Update Team Documentation

Update any internal docs that reference GitHub Actions scheduling.

## API Endpoint Changes

### `/api/schedule/process` Endpoint

This endpoint was used by GitHub Actions. It can now be:

**Option 1: Keep it** (recommended for backward compatibility)
- Works as a manual trigger
- Can be called for testing
- Useful for external monitoring services

**Option 2: Remove it**
- No longer needed since scheduler service handles everything
- Reduces attack surface
- Delete `app/api/schedule/process/route.ts`

**Recommendation:** Keep it for now. It's secured with CRON_SECRET and useful for testing.

## Environment Variables

### Main App (.env)

No changes needed! All variables remain the same:
```env
DATABASE_URL=...
LINKEDIN_CLIENT_ID=...
LINKEDIN_CLIENT_SECRET=...
# etc.
```

### Scheduler Service (.env)

New file in `scheduler-service/.env`:
```env
# Same database as main app
DATABASE_URL=postgres://...

# Scheduler configuration
SCHEDULER_INTERVAL=60000
TZ=America/New_York
LOG_LEVEL=info
```

**Important:** Both services connect to the **same** PostgreSQL database.

## Monitoring

### Before (GitHub Actions)
- Check GitHub Actions tab for runs
- Limited log retention (30 days)
- No real-time monitoring

### After (Scheduler Service)

**PM2 Monitoring:**
```bash
pm2 status                    # Service status
pm2 logs hookedin-scheduler   # View logs
pm2 monit                     # Real-time monitoring
```

**Systemd Monitoring:**
```bash
sudo systemctl status hookedin-scheduler
sudo journalctl -u hookedin-scheduler -f
```

**Docker Monitoring:**
```bash
docker ps
docker logs -f hookedin-scheduler
```

## Troubleshooting

### Posts Not Processing

**1. Check if service is running:**
```bash
pm2 status
# Should show "online"
```

**2. Check logs:**
```bash
pm2 logs hookedin-scheduler --lines 50
# Look for "Processing N post(s)"
```

**3. Check database for pending posts:**
```sql
SELECT * FROM scheduled_posts 
WHERE status = 'pending' 
AND scheduled_for <= NOW();
```

**4. Test scheduler manually:**
```bash
cd scheduler-service
npm run scheduler:test
```

### Service Keeps Crashing

**Check logs for errors:**
```bash
pm2 logs hookedin-scheduler --err
```

**Common issues:**
- Database connection failed → Check DATABASE_URL
- Prisma client not generated → Run `npx prisma generate`
- Out of memory → Increase server RAM or adjust PM2 config

### LinkedIn Token Expired

**Symptom:** Posts fail with "token expired" error

**Solution:** 
1. User needs to reconnect LinkedIn in the app
2. Service will automatically refresh tokens for future posts
3. Check `users.linkedin_token_expiry` in database

## Deployment Environments

### Development
```bash
cd scheduler-service
npm run dev
```

### Production
```bash
# Option 1: PM2 (recommended)
pm2 start pm2.config.js

# Option 2: Systemd
sudo systemctl start hookedin-scheduler

# Option 3: Docker
docker-compose up -d
```

## Rollback Plan

If you need to rollback to GitHub Actions:

**1. Restore workflow file:**
```bash
git checkout HEAD~1 .github/workflows/scheduler.yml
git commit -m "Restore GitHub Actions scheduler"
git push
```

**2. Re-add GitHub secrets:**
- `APP_URL`
- `CRON_SECRET`

**3. Make repo public** (if it was private)

**4. Stop scheduler service:**
```bash
pm2 stop hookedin-scheduler
pm2 delete hookedin-scheduler
```

## Performance Comparison

| Metric | GitHub Actions | Scheduler Service |
|--------|----------------|-------------------|
| **Latency** | ~1-2 minutes | ~1 minute (configurable) |
| **Reliability** | 99%+ | 99.9%+ (with proper server) |
| **Cost** | Free (public) / $0.008/min (private) | Server cost ($5-10/month) |
| **Control** | Limited | Full |
| **Logs** | 30 days | Unlimited (your server) |
| **Customization** | YAML only | Full Node.js control |

## FAQ

### Q: Do I need to change my database schema?
**A:** No! The database schema remains identical.

### Q: Will scheduled posts created before migration still work?
**A:** Yes! The scheduler service reads from the same `scheduled_posts` table.

### Q: Can I run both GitHub Actions AND the scheduler service?
**A:** Technically yes, but not recommended. They would both try to process the same posts, causing duplicates or race conditions.

### Q: What happens if the scheduler service goes down?
**A:** Posts won't be processed until the service restarts. Once restarted, it will process any overdue posts. Posts more than 24 hours overdue are automatically cleaned up.

### Q: How do I scale this for high volume?
**A:** 
- Increase `SCHEDULER_INTERVAL` to 30 seconds
- Run on a more powerful server
- Optimize database queries
- Consider adding Redis queue (advanced)

### Q: Can I run this on a free tier server?
**A:** Yes! Oracle Cloud, Google Cloud, and AWS offer free tier instances that can run this service.

## Security Considerations

### Database Access
- ✅ Same security as main app
- ✅ Use SSL connection (`sslmode=require`)
- ✅ Restrict database access by IP if possible

### Server Security
- ✅ Use firewall (only allow SSH)
- ✅ Use SSH keys, disable password auth
- ✅ Keep system updated
- ✅ Use non-root user to run service
- ✅ No public-facing ports (service doesn't expose HTTP)

### Token Security
- ✅ LinkedIn tokens stored in database (same as before)
- ✅ No tokens in code or logs
- ✅ Automatic token refresh
- ✅ Encrypted database connection

## Cost Analysis

### GitHub Actions (Private Repo)
- 2,000 free minutes/month
- Each run: ~1 minute
- Runs per day: 1,440 (every minute)
- Monthly minutes: ~43,200
- Overage cost: $0.008/minute
- **Monthly cost: ~$330** (for private repo)

### Scheduler Service
- VPS: $5-10/month
- Scales to any volume
- **Monthly cost: $5-10**

**Savings: $320/month** 🎉

### GitHub Actions (Public Repo)
- Free unlimited
- But repo must be public
- Your code is exposed

### Scheduler Service (Any Repo)
- $5-10/month
- Repo can be private
- Code stays secure

**Winner: Scheduler Service** (unless you want public repo)

## Timeline

- **Before**: GitHub Actions scheduler
- **Now**: Standalone scheduler service
- **Future**: Possible enhancements:
  - Health check HTTP endpoint
  - Metrics/analytics dashboard
  - Multi-instance support with leader election
  - Redis queue for high volume

## Support

**Scheduler Service Issues:**
- Check `scheduler-service/README.md`
- Check `scheduler-service/DEPLOYMENT.md`
- Review logs: `pm2 logs hookedin-scheduler`

**Main App Issues:**
- No changes to main app
- Everything works as before
- UI remains identical

## Conclusion

The migration to a standalone scheduler service provides:
- ✅ Better reliability
- ✅ More control
- ✅ Cost savings
- ✅ Private repo support
- ✅ Better logging and monitoring

The main app remains unchanged, and scheduled posts continue to work exactly as before.

---

**Migration completed**: June 11, 2026
**Version**: 1.0.0
**Status**: Production Ready ✅
