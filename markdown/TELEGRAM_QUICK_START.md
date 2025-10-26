# Telegram Bot - Быстрый старт

## 🚀 За 5 минут

### 1. Настройте .env.local

```bash
# Добавьте эти переменные:
TELEGRAM_BOT_TOKEN=your_bot_token
TELEGRAM_WEBHOOK_SECRET=random_secret_32chars
AUDIO_SERVICE_URL=http://localhost:5000
```

### 2. Установите Python зависимости

```bash
cd scripts
pip install -r requirements.txt
cd ..
```

### 3. Запустите сервисы

**Терминал 1:**
```bash
pnpm dev
```

**Терминал 2:**
```bash
pnpm audio:service
```

**Терминал 3 (для локальной разработки):**
```bash
pnpm tunnel
# Скопируйте URL и обновите NEXT_PUBLIC_APP_URL в .env.local
```

### 4. Установите вебхук

```bash
pnpm webhook:setup
```

### 5. Готово! 🎉

Откройте бота в Telegram и отправьте `/start`

## 📋 Проверочный список

- [ ] `TELEGRAM_BOT_TOKEN` установлен
- [ ] `BOT_TOKEN` установлен (для Aurora API)
- [ ] `BLOB_READ_WRITE_TOKEN` установлен
- [ ] Python сервис запущен (`http://localhost:5000/health`)
- [ ] Next.js запущен (`http://localhost:3000`)
- [ ] Вебхук установлен (`pnpm webhook:info`)
- [ ] Публичный URL доступен (для локальной разработки используйте туннель)

## 🐛 Проблемы?

### Бот не отвечает
```bash
pnpm webhook:info  # Проверить статус вебхука
```

### Ошибка транскрипции
```bash
curl http://localhost:5000/health  # Проверить Python сервис
ffmpeg -version  # Проверить ffmpeg
```

### Ошибка загрузки фото
Проверьте `BLOB_READ_WRITE_TOKEN` в `.env.local`

## 📚 Подробная документация

См. [TELEGRAM_WEBHOOK_SETUP.md](./TELEGRAM_WEBHOOK_SETUP.md)

## 🔄 Переход с polling на webhooks

Если у вас был `scripts/bot.py`:

1. **Остановите** старый бот
2. Удалите старый вебхук: `pnpm webhook:delete`
3. Следуйте инструкциям выше

## 💡 Полезные команды

```bash
# Управление вебхуками
pnpm webhook:setup      # Установить
pnpm webhook:info       # Проверить статус
pnpm webhook:delete     # Удалить

# Запуск
pnpm dev                # Next.js
pnpm audio:service      # Python аудио сервис
pnpm tunnel             # Туннель для локальной разработки
```

