#!/usr/bin/env bash
# Автоматизированный деплой Next.js приложения aurora-2 под пользователем без sudo.
# Использование:
#   bash scripts/deploy.sh            # обычный деплой
#   OPENROUTER_API_KEY=sk-xxx bash scripts/deploy.sh   # передать ключ через окружение
#
# Что делает:
# 1. Проверяет наличие pnpm
# 2. Добавляет OPENROUTER_API_KEY в .env.local если передан или отсутствует
# 3. Устанавливает зависимости (pnpm install)
# 4. Сборка (pnpm build)
# 5. Запуск через локально установленный pm2 (без глобальной установки)
# 6. Создаёт ecosystem.config.js при отсутствии
# 7. Сохраняет состояние pm2 (pm2 save)
#
# Дополнительно (требует sudo, НЕ выполняется здесь):
# - Установка nginx, certbot, настройка /etc/nginx/sites-available/avrora.click
# - pm2 startup systemd
# См. docs/nginx.conf и пример systemd юнита ниже.
#
# Пример systemd unit (сохранить как /etc/systemd/system/pm2-adiom.service):
# [Unit]
# Description=PM2 process manager
# After=network.target
# [Service]
# Type=forking
# User=adiom
# LimitNOFILE=infinity
# LimitNPROC=infinity
# LimitCORE=infinity
# Environment=PATH=/home/adiom/.local/share/pnpm:/usr/local/bin:/usr/bin:/bin
# Environment=PNPM_HOME=/home/adiom/.local/share/pnpm
# PIDFile=/home/adiom/.pm2/pm2.pid
# ExecStart=/home/adiom/aurora-2/node_modules/.bin/pm2 resurrect
# ExecReload=/home/adiom/aurora-2/node_modules/.bin/pm2 reload all
# ExecStop=/home/adiom/aurora-2/node_modules/.bin/pm2 kill
# [Install]
# WantedBy=multi-user.target
#
# После создания юнита:
# sudo systemctl daemon-reload
# sudo systemctl enable pm2-adiom
# sudo systemctl start pm2-adiom
#
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

log() { printf "\033[1;32m[DEPLOY]\033[0m %s\n" "$*"; }
err() { printf "\033[1;31m[ERROR]\033[0m %s\n" "$*" >&2; }

if ! command -v pnpm >/dev/null 2>&1; then
  err "pnpm не найден. Установи pnpm прежде чем продолжать."
  exit 1
fi

# Настройка PNPM_HOME (на случай если нужен локальный глобальный bin)
if [ -z "${PNPM_HOME:-}" ]; then
  export PNPM_HOME="$HOME/.local/share/pnpm"
  mkdir -p "$PNPM_HOME"
  export PATH="$PNPM_HOME:$PATH"
fi

# OPENROUTER_API_KEY из окружения (если передан)
if [ -n "${OPENROUTER_API_KEY:-}" ]; then
  if grep -q '^OPENROUTER_API_KEY=' .env.local 2>/dev/null; then
    log "Обновляю OPENROUTER_API_KEY в .env.local"
    sed -i.bak 's/^OPENROUTER_API_KEY=.*/OPENROUTER_API_KEY='"${OPENROUTER_API_KEY}"'/' .env.local
  else
    log "Добавляю OPENROUTER_API_KEY в .env.local"
    echo "OPENROUTER_API_KEY=${OPENROUTER_API_KEY}" >> .env.local
  fi
else
  if ! grep -q '^OPENROUTER_API_KEY=' .env.local 2>/dev/null; then
    log "OPENROUTER_API_KEY не задан, добавляю заглушку"
    echo "OPENROUTER_API_KEY=dummy-openrouter-key" >> .env.local
  fi
fi

log "Проверяю наличие ecosystem.config.js"
if [ ! -f ecosystem.config.js ]; then
cat > ecosystem.config.js <<'EOF'
module.exports = {
  apps: [
    {
      name: 'aurora',
      script: 'pnpm',
      args: 'start',
      cwd: __dirname,
      interpreter: '/usr/bin/env',
      env: {
        NODE_ENV: 'production'
      },
      max_memory_restart: '600M',
      watch: false
    }
  ]
};
EOF
  log "Создан ecosystem.config.js"
fi

log "Устанавливаю зависимости"
pnpm install --frozen-lockfile || pnpm install

log "Сборка проекта"
if ! pnpm build; then
  err "Сборка не удалась"
  exit 1
fi

PM2_BIN="./node_modules/.bin/pm2"
if [ ! -x "$PM2_BIN" ]; then
  log "pm2 не установлен локально, добавляю"
  pnpm add pm2
fi

log "Останавливаю предыдущий процесс (если есть)"
$PM2_BIN delete aurora >/dev/null 2>&1 || true

log "Старт через pm2 (ecosystem)"
$PM2_BIN start ecosystem.config.js --only aurora --time

log "Сохранение текущих процессов pm2"
$PM2_BIN save || true

log "Статус процессов"
$PM2_BIN list

log "Готово. Приложение должно слушать порт 3000. Проверь: curl -I http://localhost:3000"

exit 0
