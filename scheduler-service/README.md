# HookedIn Scheduler Service

Standalone Node.js service that processes scheduled LinkedIn posts for HookedIn.

## Features

- ✅ Processes scheduled posts every minute
- ✅ Automatic LinkedIn token refresh
- ✅ Media upload support (images, videos, documents, articles)
- ✅ Organization page posting
- ✅ Auto-deployment via GitHub Actions

## Server Deployment

This service is automatically deployed to your server when you push changes to `scheduler-service/` folder to the `main` branch.

### Server Details
- **Host**: api.hookedin.zeppelinlabs.digital
- **IP**: 178.128.49.219
- **User**: bitewise
- **Path**: /opt/hookedin/scheduler-service
- **Auto-deploys**: On push to main (only scheduler-service changes)

### GitHub Secrets Required

Configure these in GitHub repo → Settings → Secrets:

- `SERVER_HOST`: 178.128.49.219
- `SERVER_USER`: bitewise
- `SERVER_SSH_KEY`: Your private SSH key

### Environment Configuration

On the server, create `/opt/hookedin/scheduler-service/.env`:

```env
DATABASE_URL=postgres://...
LINKEDIN_CLIENT_ID=...
LINKEDIN_CLIENT_SECRET=...
SCHEDULER_INTERVAL=60000
TZ=America/New_York
LOG_LEVEL=info
NODE_ENV=production
```

## Local Development

```bash
cd scheduler-service
npm install
./setup-prisma.sh
npx prisma generate
npm run build

# Test
npm run scheduler:test

# Development mode
npm run dev
```

## PM2 Commands (On Server)

```bash
# Status
pm2 status hookedin-scheduler

# Logs
pm2 logs hookedin-scheduler

# Restart
pm2 restart hookedin-scheduler

# Stop
pm2 stop hookedin-scheduler
```

## How It Works

Every minute, the service:
1. Queries database for pending scheduled posts
2. Refreshes LinkedIn tokens if expired
3. Uploads media if present
4. Posts to LinkedIn (personal or organization)
5. Updates post status to `posted` or `failed`
6. Cleans up posts over 24 hours old

## Troubleshooting

**Service not running:**
```bash
pm2 status
pm2 logs hookedin-scheduler --err
```

**Posts not processing:**
1. Check database for pending posts
2. Verify LinkedIn tokens are valid
3. Check service logs for errors

**Deploy failed:**
- Check GitHub Actions logs
- Verify SSH connection works
- Check server permissions
