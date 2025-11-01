#!/bin/bash

echo "=== PM2 Startup Check ==="
echo ""

echo "1. Checking systemd service status:"
systemctl is-enabled pm2-adiom 2>/dev/null && echo "✓ pm2-adiom service is enabled" || echo "✗ pm2-adiom service is NOT enabled"
echo ""

echo "2. Checking PM2 processes:"
cd ~/aurora-2
pnpm exec pm2 list
echo ""

echo "3. Checking saved PM2 dump:"
if [ -f ~/.pm2/dump.pm2 ]; then
  echo "✓ PM2 dump file exists:"
  cat ~/.pm2/dump.pm2 | grep -E '"name"|"pm_exec_path"' | head -20
else
  echo "✗ PM2 dump file not found"
fi
echo ""

echo "4. Checking if processes will resurrect:"
echo "Processes configured for auto-start:"
pnpm exec pm2 prettylist | grep -E 'name|pm_exec_path' || echo "No processes configured"
