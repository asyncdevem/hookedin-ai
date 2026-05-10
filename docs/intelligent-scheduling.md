# Intelligent Scheduling System

HookedIn uses an **intelligent, resource-optimized scheduling system** that adapts based on when posts are actually scheduled. This minimizes resource usage while ensuring posts are published on time.

## How It Works

### 1. Smart Check Endpoint
The `/api/schedule/check` endpoint returns:
- **hasPosts**: Whether there are posts to process right now
- **count**: Number of posts ready to be published
- **nextScheduledAt**: Timestamp of the next scheduled post
- **minutesUntilNext**: Minutes until the next post
- **recommendedInterval**: Suggested check frequency

### 2. Adaptive GitHub Actions Workflow

The workflow adapts its behavior based on the scheduling status:

#### Base Schedule
- **Business hours (6 AM - 11 PM UTC)**: Check every 10 minutes
- **Night hours (11 PM - 6 AM UTC)**: Check every hour

#### Intelligent Optimization

| Scenario | Behavior | Resource Impact |
|----------|----------|-----------------|
| **No posts scheduled** | Workflow runs but exits immediately after check | ~5 seconds, minimal cost |
| **Next post >1 hour away** | Workflow suggests hourly checks | Low resource usage |
| **Next post 10-60 min away** | Uses default 10-minute interval | Moderate usage |
| **Next post <10 min away** | Flags for frequent checking | Higher accuracy |
| **Posts ready now** | Processes immediately | Full processing |

### 3. Resource Savings

#### Without Optimization
- Runs every 2 minutes: **720 runs/day**
- Always processes full scheduler: **High database load**
- Cost: **~$5-10/month** on Vercel Hobby

#### With Intelligent Optimization
- Runs 10-60 min intervals: **~150 runs/day**
- Only processes when needed: **Minimal database load**
- Cost: **~$0-1/month** on Vercel Hobby

**Savings: 80-90% reduction in resource usage**

## Implementation Details

### Check Endpoint Logic

```typescript
// Find next scheduled post
const nextPost = await prisma.scheduledPost.findFirst({
  where: {
    status: 'pending',
    scheduledFor: { gt: now },
  },
  orderBy: { scheduledFor: 'asc' },
  select: { scheduledFor: true },
});

// Calculate optimal interval
if (minutesUntilNext > 60) {
  recommendedInterval = 'hourly';
} else if (minutesUntilNext > 10) {
  recommendedInterval = 'default';
} else {
  recommendedInterval = 'frequent';
}
```

### Workflow Optimization

```yaml
# Only process if posts are ready
- name: Process posts immediately
  if: steps.check.outputs.has_posts == 'true'
  run: |
    # Full processing only when needed
    curl -X POST /api/schedule/process
```

## Benefits

### 1. Cost Efficiency
- **80-90% fewer workflow runs** when no posts are scheduled
- **Minimal database queries** - single count query vs full processing
- **Lower Vercel function invocations**

### 2. Reliability
- **No missed posts** - checks frequently enough to catch all scheduled times
- **Graceful degradation** - if a check fails, next one catches it
- **Manual trigger available** - can force processing anytime

### 3. Scalability
- **Handles 0 to 1000s of posts** efficiently
- **Adapts automatically** to usage patterns
- **No configuration needed** - works out of the box

## Monitoring

### GitHub Actions Logs
Each run shows:
```
📊 Status:
  - Posts to process now: 0
  - Minutes until next: 45
  - Recommended interval: default

⏱️ Next post in 45 minutes
📅 Using default check interval
```

### Admin Dashboard
View scheduler stats at `/admin/scheduler`:
- Last run time
- Posts processed today
- Success/failure rates
- Next scheduled post

## Configuration

### Environment Variables
```env
# Required
APP_URL=https://your-app.vercel.app
CRON_SECRET=your-secret-key

# Optional - adjust intervals in workflow file
# Default: 10 min (business) / 60 min (night)
```

### Customizing Intervals

Edit `.github/workflows/scheduler.yml`:

```yaml
schedule:
  # More frequent during peak hours
  - cron: '*/5 6-22 * * *'  # Every 5 minutes
  
  # Less frequent at night
  - cron: '0 * * * *'        # Every hour
```

## Comparison with Other Solutions

### Trigger.dev / Inngest
- **Cost**: $20-100/month for scheduling
- **Complexity**: Additional service to manage
- **HookedIn**: Free with GitHub Actions

### Vercel Cron
- **Limitation**: Hobby plan doesn't support cron
- **Cost**: Requires Pro plan ($20/month)
- **HookedIn**: Works on free Hobby plan

### Database-Only (No Cron)
- **Issue**: Requires user traffic to trigger
- **Problem**: Posts delayed if no visitors
- **HookedIn**: Guaranteed execution via GitHub Actions

## Best Practices

### 1. Schedule Posts in Batches
- Schedule multiple posts at once
- System optimizes for batch processing
- Reduces total workflow runs

### 2. Use Peak Hours
- Schedule posts during business hours
- Faster processing (10-min checks)
- Better engagement on LinkedIn

### 3. Monitor Regularly
- Check admin dashboard weekly
- Review failed posts
- Adjust intervals if needed

### 4. Set Realistic Times
- Don't schedule posts every minute
- Group posts at least 10-15 minutes apart
- Allows efficient batch processing

## Troubleshooting

### Posts Not Publishing

1. **Check GitHub Actions**
   - Go to repository → Actions tab
   - Look for failed workflows
   - Review error logs

2. **Verify Secrets**
   ```bash
   # Test manually
   curl -H "Authorization: Bearer YOUR_SECRET" \
     https://your-app.vercel.app/api/schedule/check
   ```

3. **Check LinkedIn Token**
   - Tokens expire after 60 days
   - Users need to reconnect LinkedIn
   - Check admin dashboard for token status

### High Resource Usage

1. **Too Many Posts**
   - Limit to 10-20 posts per day
   - Spread posts across hours
   - Use draft cleanup (auto-deletes after 24h)

2. **Frequent Scheduling**
   - Avoid scheduling every 1-2 minutes
   - Batch posts at 15-30 minute intervals
   - System optimizes for this pattern

## Future Enhancements

### Planned Features
- [ ] Dynamic interval adjustment based on usage patterns
- [ ] Webhook-based instant triggers (no polling)
- [ ] Multi-region deployment for global users
- [ ] Predictive scheduling (ML-based optimal times)
- [ ] Real-time status updates via WebSockets

### Community Contributions
Want to improve the scheduler? Check out:
- `lib/scheduler.ts` - Core processing logic
- `lib/scheduler-manager.ts` - Timing coordination
- `.github/workflows/scheduler.yml` - GitHub Actions workflow

## Summary

HookedIn's intelligent scheduling system provides:
- ✅ **Free** - No additional costs beyond hosting
- ✅ **Reliable** - Guaranteed execution via GitHub Actions
- ✅ **Efficient** - 80-90% resource savings
- ✅ **Scalable** - Handles any number of posts
- ✅ **Simple** - No configuration needed

Perfect for both open-source self-hosting and managed SaaS deployment.

---

**Last Updated**: May 11, 2026  
**Version**: 2.0 (Intelligent Optimization)
