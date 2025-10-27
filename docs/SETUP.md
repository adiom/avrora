# Настройка окружения

## Требования

- Node.js 18+
- PostgreSQL 14+
- pnpm

## Установка

1. Установите зависимости:
   ```bash
   pnpm install
   ```

2. Настройте базу данных:
   - Создайте базу данных PostgreSQL
   - Обновите `DATABASE_URL` в `.env.local`

3. Выполните миграции:
   ```bash
   pnpm db:push
   ```

4. Запустите сервер разработки:
   ```bash
   pnpm dev
   ```

## Переменные окружения

Создайте файл `.env.local` со следующими переменными:

```env
# Базовые настройки
NODE_ENV=development
NEXTAUTH_SECRET=your-secret-key
NEXTAUTH_URL=http://localhost:3000

# База данных
DATABASE_URL="postgresql://user:password@localhost:5432/aurora"

# Аутентификация
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

# Хранилище файлов
BLOB_READ_WRITE_TOKEN=

# Настройки ИИ
OPENAI_API_KEY=
ANTHROPIC_API_KEY=
```
