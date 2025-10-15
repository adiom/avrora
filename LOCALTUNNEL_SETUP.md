# Настройка LocalTunnel для локальной разработки

## Зачем нужен?

Telegram webhook требует публичный HTTPS URL. LocalTunnel создаёт туннель между вашим локальным сервером и публичным URL.

## Быстрый старт

### 1. Запустите dev сервер

```bash
pnpm dev
```

### 2. В другом терминале запустите туннель

```bash
pnpm tunnel
```

Вы увидите:
```
✅ Tunnel created!
📡 Public URL: https://aurora-dev.loca.lt

Add to your .env.local:
NEXT_PUBLIC_APP_URL=https://aurora-dev.loca.lt
```

### 3. Добавьте URL в .env.local

```bash
NEXT_PUBLIC_APP_URL=https://aurora-dev.loca.lt
```

### 4. Перезапустите dev сервер

```bash
# Остановите dev (Ctrl+C) и запустите снова
pnpm dev
```

### 5. Настройте бота

Теперь можно настроить бота через UI в `/messages` — webhook автоматически будет установлен на публичный URL.

## Кастомный subdomain

Чтобы каждый раз получать одинаковый URL, добавьте в `.env.local`:

```bash
LOCALTUNNEL_SUBDOMAIN=your-custom-name
```

## Альтернативы

### Ngrok (рекомендуется для продакшена)

```bash
# Установка
brew install ngrok

# Запуск
ngrok http 3000

# В .env.local
NEXT_PUBLIC_APP_URL=https://abc123.ngrok.io
```

### Cloudflare Tunnel

```bash
# Установка
brew install cloudflared

# Запуск
cloudflared tunnel --url localhost:3000

# В .env.local
NEXT_PUBLIC_APP_URL=https://abc-123.trycloudflare.com
```

## Troubleshooting

### "Tunnel connection failed"

- Проверьте что dev сервер запущен на порту 3000
- Попробуйте другой subdomain
- Проверьте интернет-соединение

### "This site can't be reached"

- Localtunnel иногда показывает предупреждение при первом визите
- Нажмите "Click to Continue" или используйте ngrok

### Webhook не работает

- Убедитесь что NEXT_PUBLIC_APP_URL в .env.local совпадает с URL туннеля
- Перезапустите dev сервер после изменения .env.local
- Проверьте логи в терминале где запущен туннель

## Постоянный URL для разработки

Для стабильной разработки рекомендую использовать ngrok с платным аккаунтом ($8/мес):
- Постоянный URL без рандомных хешей
- Надёжнее чем localtunnel
- Больше возможностей (инспекция трафика, replay запросов)

