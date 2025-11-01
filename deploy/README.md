# Aurora 2 Production Deployment Guide

This directory contains production deployment configurations for Aurora 2 (avrora.click).

## 📋 Prerequisites

### Server Requirements
- **OS**: Ubuntu 20.04+ or similar Linux distribution
- **Node.js**: v20.x (via nvm recommended)
- **pnpm**: Latest version (`npm install -g pnpm`)
- **PM2**: Latest version (`npm install -g pm2`)
- **nginx**: Latest stable version
- **PostgreSQL**: 14+ (or Vercel Postgres)
- **Redis**: Optional, for resumable streams
- **Python 3.8+**: Optional, for audio transcription service

### Domain & SSL
- Domain `avrora.click` pointing to server IP
- Let's Encrypt SSL certificates installed at:
  - `/etc/letsencrypt/live/avrora.click/fullchain.pem`
  - `/etc/letsencrypt/live/avrora.click/privkey.pem`

## 🚀 Initial Server Setup

### 1. Install Dependencies

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js via nvm
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
source ~/.bashrc
nvm install 20
nvm use 20

# Install pnpm
npm install -g pnpm

# Install PM2
npm install -g pm2

# Install nginx
sudo apt install nginx -y

# Install PostgreSQL (if not using Vercel Postgres)
sudo apt install postgresql postgresql-contrib -y

# Install Redis (optional)
sudo apt install redis-server -y

# Install Python (for audio service)
sudo apt install python3 python3-pip -y
```

### 2. Create Directories

```bash
# Application directory
sudo mkdir -p /var/www/avrora
sudo chown -R $USER:$USER /var/www/avrora

# Log directories
sudo mkdir -p /var/log/avrora
sudo chown -R $USER:$USER /var/log/avrora

sudo mkdir -p /var/log/nginx
```

### 3. Install SSL Certificates

```bash
# Install certbot
sudo apt install certbot python3-certbot-nginx -y

# Get certificates
sudo certbot certonly --nginx -d avrora.click

# Verify certificates exist
ls -la /etc/letsencrypt/live/avrora.click/
```

### 4. Configure nginx

```bash
# Copy nginx configuration
sudo cp deploy/nginx.conf /etc/nginx/sites-available/avrora.click

# Create symlink
sudo ln -s /etc/nginx/sites-available/avrora.click /etc/nginx/sites-enabled/

# Remove default site if exists
sudo rm -f /etc/nginx/sites-enabled/default

# Test configuration
sudo nginx -t

# Restart nginx
sudo systemctl restart nginx

# Enable nginx on boot
sudo systemctl enable nginx
```

## 📦 Application Deployment

### 1. Clone Repository

```bash
cd /var/www/avrora
git clone YOUR_REPO_URL current
cd current
```

### 2. Setup Environment Variables

```bash
# Copy and edit production environment file
cp .env.example .env.production

# Edit with your production values
nano .env.production
```

Required environment variables:
```env
# Database
POSTGRES_URL=postgresql://user:password@host:5432/database

# Authentication
AUTH_SECRET=your-secret-key-here

# AI Providers
OPENROUTER_API_KEY=sk-or-v1-...
MEGALLM_API_KEY=sk-...
SONAR_API_KEY=pplx-...

# Telegram
TELEGRAM_BOT_TOKEN=your-bot-token
TELEGRAM_BOT_USERNAME=your-bot-username

# Redis (optional, for resumable streams)
REDIS_URL=redis://localhost:6379

# Vercel Blob Storage
BLOB_READ_WRITE_TOKEN=vercel_blob_...

# Audio Service (optional)
AUDIO_SERVICE_URL=http://localhost:8000

# Base URL
NEXT_PUBLIC_BASE_URL=https://avrora.click
```

### 3. Install Dependencies & Build

```bash
# Install dependencies
pnpm install --frozen-lockfile

# Run database migrations
pnpm db:migrate

# Build for production
pnpm build
```

### 4. Start with PM2

```bash
# Start all services
pm2 start deploy/ecosystem.config.js

# Save PM2 configuration
pm2 save

# Setup PM2 to start on boot
pm2 startup
# Follow the command it outputs (usually sudo with systemctl)

# Check status
pm2 status

# View logs
pm2 logs
```

## 🔄 Update Deployment

### Quick Update

```bash
cd /var/www/avrora/current

# Pull latest changes
git pull origin main

# Install dependencies (if package.json changed)
pnpm install --frozen-lockfile

# Run migrations (if schema changed)
pnpm db:migrate

# Rebuild
pnpm build

# Reload PM2 (zero-downtime)
pm2 reload deploy/ecosystem.config.js

# Or restart all
pm2 restart all
```

### Using PM2 Deploy (Automated)

First, update `deploy/ecosystem.config.js`:
- Set correct repository URL (line 128)
- Set deployment user and path

Then deploy:
```bash
# Initial setup (first time only)
pm2 deploy deploy/ecosystem.config.js production setup

# Deploy updates
pm2 deploy deploy/ecosystem.config.js production
```

## 📊 Monitoring

### PM2 Monitoring

```bash
# View status
pm2 status

# View logs (all apps)
pm2 logs

# View logs (specific app)
pm2 logs avrora-prod

# View real-time monitoring
pm2 monit

# View detailed info
pm2 info avrora-prod
```

### Log Files

Application logs:
- `/var/log/avrora/error.log` - Error logs
- `/var/log/avrora/out.log` - Output logs
- `/var/log/avrora/combined.log` - Combined logs
- `/var/log/avrora/bot-*.log` - Telegram bot logs
- `/var/log/avrora/audio-*.log` - Audio service logs

nginx logs:
- `/var/log/nginx/avrora.access.log` - Access logs
- `/var/log/nginx/avrora.error.log` - Error logs

### View Logs

```bash
# Tail application logs
tail -f /var/log/avrora/combined.log

# Tail nginx access logs
sudo tail -f /var/log/nginx/avrora.access.log

# Search for errors
grep -i error /var/log/avrora/error.log

# PM2 logs with filtering
pm2 logs --lines 100
```

## 🔧 Maintenance

### Restart Services

```bash
# Restart Next.js app
pm2 restart avrora-prod

# Restart Telegram bot
pm2 restart avrora-telegram-bot

# Restart all
pm2 restart all

# Reload with zero-downtime
pm2 reload all
```

### Stop Services

```bash
# Stop specific app
pm2 stop avrora-prod

# Stop all
pm2 stop all

# Delete from PM2
pm2 delete avrora-prod
```

### SSL Certificate Renewal

Certbot auto-renewal is configured by default. To manually renew:

```bash
# Test renewal
sudo certbot renew --dry-run

# Force renewal
sudo certbot renew --force-renewal

# Restart nginx after renewal
sudo systemctl restart nginx
```

### Database Backup

```bash
# Backup PostgreSQL database
pg_dump $POSTGRES_URL > backup-$(date +%Y%m%d-%H%M%S).sql

# Restore from backup
psql $POSTGRES_URL < backup-20250102-030000.sql
```

### Clear Logs

```bash
# Clear PM2 logs
pm2 flush

# Clear old nginx logs (keep last 7 days)
sudo find /var/log/nginx -name "*.log" -mtime +7 -delete

# Rotate logs manually
sudo logrotate /etc/logrotate.d/nginx
```

## 🐛 Troubleshooting

### Application Won't Start

```bash
# Check PM2 logs
pm2 logs avrora-prod --lines 50

# Check if port 3000 is in use
sudo lsof -i :3000

# Kill process on port 3000
sudo kill -9 $(sudo lsof -t -i:3000)

# Check environment variables
pm2 show avrora-prod
```

### nginx Errors

```bash
# Test nginx configuration
sudo nginx -t

# Check nginx error logs
sudo tail -f /var/log/nginx/avrora.error.log

# Restart nginx
sudo systemctl restart nginx

# Check nginx status
sudo systemctl status nginx
```

### Database Connection Issues

```bash
# Test database connection
psql $POSTGRES_URL -c "SELECT 1"

# Check migrations status
pnpm db:studio

# Run migrations manually
pnpm db:migrate
```

### SSL Certificate Issues

```bash
# Check certificate validity
sudo certbot certificates

# Test SSL configuration
openssl s_client -connect avrora.click:443 -servername avrora.click

# Renew certificates
sudo certbot renew
```

### High Memory Usage

```bash
# Check memory usage
free -h
pm2 monit

# Restart app to free memory
pm2 restart avrora-prod

# Check for memory leaks in logs
grep -i "memory" /var/log/avrora/error.log
```

### Streaming Issues

If chat streaming is not working:

1. Check Redis connection (if enabled)
   ```bash
   redis-cli ping
   ```

2. Check nginx streaming configuration
   ```bash
   sudo nginx -t
   grep -A 10 "api/v1/chat" /etc/nginx/sites-available/avrora.click
   ```

3. Verify proxy buffering is disabled
   ```bash
   curl -N https://avrora.click/api/v1/chat
   ```

## 🔐 Security Checklist

- [ ] SSL certificates installed and auto-renewing
- [ ] Firewall configured (allow 80, 443, SSH only)
- [ ] SSH key authentication enabled (disable password auth)
- [ ] Database credentials secured
- [ ] Environment variables properly set in `.env.production`
- [ ] nginx security headers configured
- [ ] Rate limiting enabled for API endpoints
- [ ] PM2 running as non-root user
- [ ] Regular backups configured
- [ ] Log rotation configured

### Firewall Configuration

```bash
# Enable UFW
sudo ufw enable

# Allow SSH
sudo ufw allow ssh

# Allow HTTP/HTTPS
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# Check status
sudo ufw status
```

## 📈 Performance Optimization

### PM2 Cluster Mode

The production config uses cluster mode with all CPU cores:
```javascript
instances: 'max',
exec_mode: 'cluster'
```

To adjust:
```bash
# Scale to specific number
pm2 scale avrora-prod 4

# Scale up/down
pm2 scale avrora-prod +2
pm2 scale avrora-prod -1
```

### nginx Tuning

For high traffic, adjust nginx worker processes in `/etc/nginx/nginx.conf`:
```nginx
worker_processes auto;
worker_connections 4096;
```

### Database Connection Pooling

Ensure Drizzle connection pooling is configured in production for better performance.

## 📞 Support

- **Documentation**: See `CLAUDE.md` for architecture details
- **Logs**: Check `/var/log/avrora/` for application logs
- **Monitoring**: Use `pm2 monit` for real-time metrics

## 🔄 Rollback

If deployment fails:

```bash
cd /var/www/avrora/current

# Checkout previous version
git log --oneline -10
git checkout <previous-commit-hash>

# Rebuild and restart
pnpm install --frozen-lockfile
pnpm build
pm2 restart all
```

---

**Last Updated**: 2025-01-02
**Maintained By**: Adiom Team
