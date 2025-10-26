# 🚀 Быстрый старт: Автоматические предложения Авроры

## Что сделано

✅ **Система готова!** Avrora теперь автоматически обновляет предложения каждые 12 часов на основе своих интересов.

## Файлы созданы

- `lib/ai/tools/generate-suggestions-from-interests.ts` - генерация предложений
- `scripts/update-suggestions-from-interests.ts` - скрипт обновления  
- `app/api/aurora/update-suggestions-auto/route.ts` - API endpoint
- `scripts/cron-update-suggestions.sh` - cron job
- `AVRORA_SUGGESTIONS_AUTO.md` - полная документация

## Как запустить

### 1. Настройте переменные окружения

В `.env.local`:
```bash
OPENROUTER_API_KEY=your-key-here
AURORA_API_TOKEN=your-token-here
POSTGRES_URL=postgres://user:password@localhost:5432/aurora
```

### 2. Создайте интересы Авроры

```bash
# Начальные интересы
pnpm avrora:interests:init

# Или из памяти
pnpm avrora:interests:from-memory
```

### 3. Протестируйте

```bash
# Ручной запуск
pnpm avrora:update-suggestions
```

### 4. Настройте автоматизацию

```bash
# Добавить в crontab
crontab -e

# Добавить строку:
0 */12 * * * /path/to/aurora-2/scripts/cron-update-suggestions.sh
```

## Результат

🎉 **Avrora теперь живая!** Ее предложения отражают текущие интересы и обновляются автоматически каждые 12 часов.

Подробности в `AVRORA_SUGGESTIONS_AUTO.md`
