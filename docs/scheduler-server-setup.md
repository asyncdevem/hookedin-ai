# Scheduler Service - Server Setup Guide

## Server Information
- **Host**: api.hookedin.zeppelinlabs.digital
- **IP**: 178.128.49.219
- **User**: bitewise
- **OS**: Ubuntu 24.04 LTS

## Initial Server Setup (One-Time)

### 1. Connect to Server
```bash
ssh -i hookedin-ai bitewise@178.128.49.219
```

### 2. Install Node.js 20
```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
node -v  # Should show v20.x
```

### 3. Install PM2
```bash
sudo npm install -g pm2
```

### 4. Create Application Directory
```bash
sudo mkdir -p /opt/hookedin
sudo chown bitewise:bitewise /opt/hookedin
```

### 5. Clone Repository
```bash
cd /opt/hookedin
git clone git@github.com:yourusername/hookedin.git .
# Only scheduler-service folder will be used on this server
# Main app deploys to Vercel
```

### 6. Setup Scheduler Service
```bash
cd /opt/hookedin/scheduler-service
npm install
chmod +x setup-prisma.sh
./setup-prisma.sh
npx prisma generate
npm run build
```

### 7. Create Environment File
```bash
nano /opt/hookedin/scheduler-service/.env
```

Add:
```env
DATABASE_URL=postgres://...
LINKEDIN_CLIENT_ID=...
LINKEDIN_CLIENT_SECRET=...
SCHEDULER_INTERVAL=60000
TZ=America/New_York
LOG_LEVEL=info
NODE_ENV=production
```

### 8. Create Log Directory
```bash
sudo mkdir -p /var/log/hookedin-scheduler
sudo chown bitewise:bitewise /var/log/hookedin-scheduler
```

### 9. Start Service with PM2
```bash
cd /opt/hookedin/scheduler-service
pm2 start ecosystem.config.js
pm2 save
pm2 startup  # Follow the command it outputs
```

### 10. Verify Service
```bash
pm2 status
pm2 logs hookedin-scheduler
```

## GitHub Actions Setup

### Add GitHub Secrets

Go to GitHub repo → Settings → Secrets and add:

1. **SERVER_HOST**: `178.128.49.219`
2. **SERVER_USER**: `bitewise`
3. **SERVER_SSH_KEY**: Your private SSH key content

### Test Deployment

Push to main branch:
```bash
git add .
git commit -m "Setup scheduler service"
git push origin main
```

Check GitHub Actions tab for deployment status.

## Monitoring

### PM2 Commands
```bash
pm2 status                      # Check status
pm2 logs hookedin-scheduler     # View logs
pm2 restart hookedin-scheduler  # Restart service
pm2 stop hookedin-scheduler     # Stop service
pm2 monit                       # Real-time monitoring
```

### Check Logs
```bash
# Recent logs
pm2 logs hookedin-scheduler --lines 50

# Error logs only
pm2 logs hookedin-scheduler --err

# Follow logs
pm2 logs hookedin-scheduler -f
```

### System Resources
```bash
htop                   # CPU/Memory usage
df -h                  # Disk usage
free -h                # Memory usage
```

## Troubleshooting

### Service Won't Start
```bash
cd /opt/hookedin/scheduler-service
npm run scheduler:test  # Test manually
pm2 logs hookedin-scheduler --err  # Check error logs
```

### Posts Not Processing
1. Check service is running: `pm2 status`
2. Check database connection: `npx prisma db pull`
3. Check logs for errors: `pm2 logs hookedin-scheduler`

### GitHub Deploy Failed
1. Check GitHub Actions logs
2. Verify SSH connection: `ssh bitewise@178.128.49.219`
3. Check file permissions: `ls -la /opt/hookedin`

## Maintenance

### Update Dependencies
Automatic via GitHub Actions on push to main.

### Manual Update
```bash
cd /opt/hookedin
git pull origin main
cd scheduler-service
npm install
npm run build
pm2 restart hookedin-scheduler
```

### Rotate Logs
```bash
pm2 install pm2-logrotate
pm2 set pm2-logrotate:max_size 10M
pm2 set pm2-logrotate:retain 7
```

## Security Checklist
- ✅ Firewall enabled (UFW)
- ✅ Fail2Ban installed
- ✅ SSH key authentication only
- ✅ Non-root user (bitewise)
- ✅ Database SSL connection
- ✅ Environment variables secured

## Support
- Server logs: `/var/log/hookedin-scheduler/`
- PM2 logs: `pm2 logs hookedin-scheduler`
- GitHub Actions: Check Actions tab in repo
