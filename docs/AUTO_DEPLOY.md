# Настройка автоматического деплоя через GitHub Webhook

## Обзор

Система автоматического деплоя позволяет обновлять код на сервере при каждом `git push` на локальной машине. При пуше в ветку `main`, GitHub отправляет webhook на сервер, который запускает скрипт деплоя.

## Компоненты

1. **Webhook endpoint**: `POST /api/deploy/webhook` - принимает запросы от GitHub
2. **Deployment script**: `scripts/auto-deploy.sh` - выполняет git pull, build, перезагрузку PM2
3. **Middleware**: Разрешает доступ к webhook без аутентификации

## Настройка

### 1. Установить webhook secret на сервере

На сервере avrora.click добавь в `.env.production`:

```bash
ssh adiom@avrora.click
cd ~/aurora-2
echo "GITHUB_WEBHOOK_SECRET=your_random_secret_here" >> .env.production
```

Сгенерировать случайный секрет можно командой:
```bash
openssl rand -hex 32
```

### 2. Настроить webhook в GitHub

1. Открой репозиторий на GitHub
2. Перейди в **Settings** → **Webhooks** → **Add webhook**
3. Заполни форму:
   - **Payload URL**: `https://avrora.click/api/deploy/webhook`
   - **Content type**: `application/json`
   - **Secret**: Тот же секрет из `GITHUB_WEBHOOK_SECRET`
   - **Which events**: Выбери "Just the push event"
   - **Active**: ✓
4. Нажми **Add webhook**

### 3. Задеплоить изменения

На локальной машине:
```bash
cd ~/Canfly/2026/aurora-2

# Коммит изменений
git add .
git commit -m "Add auto-deployment webhook"
git push origin main
```

На сервере:
```bash
ssh adiom@avrora.click
cd ~/aurora-2
git pull origin main
pnpm build
pnpm exec pm2 reload deploy/ecosystem.config.js --update-env
```

### 4. Проверка работы

После настройки webhook, каждый `git push origin main` будет:

1. GitHub отправляет POST на `https://avrora.click/api/deploy/webhook`
2. Сервер проверяет подпись webhook
3. Запускается `scripts/auto-deploy.sh` в фоновом режиме
4. Скрипт делает:
   - `git pull origin main`
   - `pnpm install` (если изменились зависимости)
   - `pnpm db:migrate`
   - `pnpm build`
   - `pm2 reload`

Логи деплоя смотри в:
- `~/aurora-2/logs/deploy.log` - основной лог
- `/tmp/deploy-*.log` - временные логи запуска

### 5. Health check

Проверить работу endpoint:
```bash
curl https://avrora.click/api/deploy/webhook
```

Должен вернуть:
```json
{
  "status": "ok",
  "message": "GitHub webhook endpoint is ready",
  "webhookSecretConfigured": true
}
```

## Безопасность

- Webhook endpoint проверяет подпись через `x-hub-signature-256` заголовок
- Деплой происходит только для событий `push` в ветку `main`
- Скрипт запускается в фоне через `nohup`, чтобы не блокировать HTTP response

## Отладка

Если деплой не работает:

1. Проверь логи webhook на GitHub: **Settings** → **Webhooks** → **Recent Deliveries**
2. Проверь логи PM2: `ssh adiom@avrora.click "cd ~/aurora-2 && pnpm exec pm2 logs avrora-prod --lines 50"`
3. Проверь лог деплоя: `ssh adiom@avrora.click "tail -f ~/aurora-2/logs/deploy.log"`

## Отключение

Чтобы отключить автодеплой:
1. GitHub → **Settings** → **Webhooks** → Выбери webhook → **Delete**
