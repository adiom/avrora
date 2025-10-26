# Настройка Telegram Bot с вебхуками

Это руководство описывает, как настроить Telegram бота с использованием вебхуков (webhooks) вместо polling.

## Архитектура

### Компоненты

1. **Next.js API Routes** - обрабатывают вебхуки от Telegram
2. **Python микросервис** - транскрибирует аудио/голосовые сообщения
3. **Redis** (опционально) - хранит состояние пользователей
4. **Vercel Blob** - хранит загруженные фото

### Структура файлов

```
lib/telegram/
├── types.ts                    # Типы Telegram API
├── handlers/
│   ├── start.ts               # Команда /start
│   ├── new.ts                 # Команда /new
│   ├── link.ts                # Команда /link
│   └── message.ts             # Обработка сообщений
├── services/
│   ├── aurora-api.ts          # Запросы к Aurora API
│   ├── telegram-api.ts        # Запросы к Telegram Bot API
│   ├── blob-upload.ts         # Загрузка в Vercel Blob
│   ├── chat-logger.ts         # Логирование в файлы
│   └── state.ts               # Управление состоянием
└── utils/
    └── format.ts              # Форматирование текста

app/api/telegram/
├── webhook/route.ts           # Главный вебхук endpoint
└── transcribe/route.ts        # Прокси для транскрипции

scripts/
├── audio-service.py           # Python микросервис для аудио
└── setup-telegram-webhook.ts  # Установка вебхука
```

## Установка

### 1. Установите зависимости

**Node.js:**
```bash
pnpm install
```

**Python:**
```bash
cd scripts
pip install -r requirements.txt
```

Убедитесь, что установлен `ffmpeg`:
```bash
# macOS
brew install ffmpeg

# Ubuntu/Debian
sudo apt install ffmpeg

# Windows
# Скачайте с https://ffmpeg.org/download.html
```

### 2. Настройте переменные окружения

Добавьте в `.env.local`:

```env
# Telegram Bot
TELEGRAM_BOT_TOKEN=your_bot_token_here
TELEGRAM_WEBHOOK_SECRET=random_secret_32chars

# Aurora API
BOT_TOKEN=your_bot_auth_token
AURORA_BASE_URL=http://localhost:3000

# Audio Service
AUDIO_SERVICE_URL=http://localhost:5000

# Vercel Blob
BLOB_READ_WRITE_TOKEN=your_vercel_blob_token

# Redis (опционально)
REDIS_URL=redis://localhost:6379

# Public URL
NEXT_PUBLIC_APP_URL=https://your-domain.com
```

### 3. Запустите сервисы

**Терминал 1 - Next.js:**
```bash
pnpm dev
```

**Терминал 2 - Python Audio Service:**
```bash
pnpm audio:service
```

### 4. Установите вебхук

**Для локальной разработки** используйте туннель (localtunnel, ngrok):
```bash
# Запустите туннель
pnpm tunnel

# В другом терминале обновите NEXT_PUBLIC_APP_URL в .env.local
# Затем установите вебхук
pnpm webhook:setup
```

**Для продакшена:**
```bash
# Убедитесь, что NEXT_PUBLIC_APP_URL указывает на ваш домен
pnpm webhook:setup
```

### 5. Проверьте статус вебхука

```bash
pnpm webhook:info
```

## Команды

### NPM скрипты

```bash
# Управление вебхуками
pnpm webhook:setup      # Установить вебхук
pnpm webhook:info       # Информация о вебхуке
pnpm webhook:delete     # Удалить вебхук

# Запуск сервисов
pnpm dev                # Next.js (порт 3000)
pnpm audio:service      # Python audio service (порт 5000)
pnpm tunnel             # Туннель для локальной разработки
```

### Команды бота

- `/start` - Начать работу с ботом
- `/link <токен>` - Привязать Telegram аккаунт к профилю
- `/new` - Создать новый чат

## Поддерживаемые типы сообщений

- ✅ Текст
- ✅ Фото (с подписью или без)
- ✅ Голосовые сообщения (транскрибируются)
- ✅ Аудио файлы (транскрибируются)

## Как это работает

### 1. Обработка вебхука

```
Telegram → POST /api/telegram/webhook → Роутер команд → Обработчики
```

### 2. Обработка сообщения с фото

```
1. Пользователь отправляет фото
2. Бот скачивает фото через Telegram API
3. Загружает в Vercel Blob
4. Отправляет URL + текст в Aurora API
5. Aurora обрабатывает изображение
6. Бот отправляет ответ пользователю
```

### 3. Обработка голосового сообщения

```
1. Пользователь отправляет голосовое
2. Бот скачивает файл через Telegram API
3. Отправляет в Python микросервис
4. Python конвертирует OGG → WAV
5. Google Speech Recognition транскрибирует
6. Текст отправляется в Aurora API
7. Бот отправляет ответ
```

### 4. Управление состоянием

- **Redis** (если доступен): `telegram:user:{telegram_id}:state`
- **Fallback**: хранение в памяти (теряется при перезапуске)

Состояние включает:
- `current_chat_id` - ID текущего чата в Aurora
- `is_linked` - привязан ли аккаунт
- `chat_log_file` - путь к файлу лога

## Безопасность

### Проверка вебхука

Telegram может подписывать вебхуки секретным токеном. Установите `TELEGRAM_WEBHOOK_SECRET`:

```env
TELEGRAM_WEBHOOK_SECRET=random_secret_32chars
```

Вебхук проверяет заголовок `x-telegram-bot-api-secret-token`.

### Авторизация в Aurora API

Используется два заголовка:
- `x-bot-token` - токен бота для авторизации
- `x-telegram-id` - ID пользователя Telegram

## Troubleshooting

### Бот не отвечает

1. Проверьте статус вебхука:
   ```bash
   pnpm webhook:info
   ```

2. Проверьте логи Next.js (терминал 1)

3. Убедитесь, что публичный URL доступен

### Не работает транскрипция аудио

1. Проверьте, что Python сервис запущен:
   ```bash
   curl http://localhost:5000/health
   ```

2. Проверьте, что ffmpeg установлен:
   ```bash
   ffmpeg -version
   ```

3. Проверьте логи Python сервиса

### Не загружаются фото

1. Проверьте `BLOB_READ_WRITE_TOKEN` в `.env.local`

2. Проверьте логи Next.js на ошибки Vercel Blob

## Миграция с polling на webhooks

Если у вас был `scripts/bot.py` с polling:

1. **Остановите** старый бот (polling и webhooks конфликтуют)
2. Удалите webhook если был:
   ```bash
   pnpm webhook:delete
   ```
3. Следуйте инструкциям установки выше

## Production Deployment

### Vercel

1. Добавьте переменные окружения в Vercel Dashboard
2. Установите `NEXT_PUBLIC_APP_URL` на ваш домен Vercel
3. Deploy проект
4. Запустите `pnpm webhook:setup` локально (или через Vercel CLI)

### Python Audio Service

Разверните отдельно на:
- **Railway.app**
- **Fly.io**
- **Heroku**
- Любой VPS

Обновите `AUDIO_SERVICE_URL` на публичный URL.

## Дополнительно

### Отключение транскрипции

Если не нужна транскрипция аудио, бот будет игнорировать голосовые сообщения.
Просто не запускайте Python сервис.

### Использование другого провайдера транскрипции

Измените `lib/telegram/handlers/message.ts`:

```typescript
async function transcribeAudio(fileBuffer: Buffer): Promise<string | null> {
  // Ваша реализация (OpenAI Whisper, Google Cloud STT и т.д.)
}
```

## Лицензия

Смотрите LICENSE в корне проекта.

