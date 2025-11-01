#!/bin/bash

# Aurora 2 Auto-Deployment Script
# Triggered by GitHub webhook
# Runs on server: /home/adiom/aurora-2

set -e

DEPLOY_DIR="$HOME/aurora-2"
LOG_FILE="$DEPLOY_DIR/logs/deploy.log"
mkdir -p "$DEPLOY_DIR/logs"

# Logging function
log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a "$LOG_FILE"
}

log "=== Starting auto-deployment ==="

# Change to project directory
cd "$DEPLOY_DIR" || exit 1
log "Working directory: $DEPLOY_DIR"

# Fetch latest changes
log "Fetching from remote..."
git fetch origin main

# Check if there are updates
LOCAL=$(git rev-parse HEAD)
REMOTE=$(git rev-parse origin/main)

if [ "$LOCAL" = "$REMOTE" ]; then
    log "Already up to date. No deployment needed."
    exit 0
fi

log "Updates detected. Local: ${LOCAL:0:7}, Remote: ${REMOTE:0:7}"

# Stash any local changes
if ! git diff-index --quiet HEAD --; then
    log "Stashing local changes..."
    git stash
fi

# Pull latest code
log "Pulling latest code from origin/main..."
git pull origin main

# Check if dependencies changed
DEPS_CHANGED=false
if git diff --name-only "$LOCAL" "$REMOTE" | grep -qE "package.json|pnpm-lock.yaml"; then
    DEPS_CHANGED=true
    log "Dependencies changed, running pnpm install..."
    pnpm install --frozen-lockfile
else
    log "No dependency changes detected, skipping install"
fi

# Run database migrations
log "Running database migrations..."
pnpm db:migrate || log "Warning: migrations failed or not needed"

# Build the application
log "Building application..."
pnpm build

# Reload PM2 processes
log "Reloading PM2 processes..."
cd "$DEPLOY_DIR"
pnpm exec pm2 reload deploy/ecosystem.config.js --update-env

# Save PM2 state
pnpm exec pm2 save

# Get commit message
COMMIT_MSG=$(git log -1 --pretty=%B "$REMOTE")

log "=== Deployment completed successfully ==="
log "Deployed commit: ${REMOTE:0:7}"
log "Commit message: $COMMIT_MSG"

exit 0
