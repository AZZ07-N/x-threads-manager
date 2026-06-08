#!/usr/bin/env bash
# Pull latest code and restart the service. Run on the server.
set -euo pipefail
cd /home/ubuntu/x-threads
git pull
npm install
npx prisma migrate deploy
npm run build
sudo systemctl restart x-threads
echo "--- deployed; service status ---"
sudo systemctl --no-pager status x-threads | head -n 6
