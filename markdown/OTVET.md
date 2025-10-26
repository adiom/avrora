# Обзор проекта

## Назначение и стек
- Шаблон чат‑приложения на Next.js App Router с AI SDK.
- Клиент: React 19 RC, Tailwind, shadcn/ui (Radix UI).
- Сервер: Server Actions, NextAuth (Credentials + гость), Postgres + Drizzle ORM.
- Тесты: Playwright. Линтинг/форматирование: ESLint + Biome.

## Структура каталогов
- `app/(chat)`: страницы чата, серверные экшены (`actions.ts`).
- `app/(auth)`: аутентификация (`auth.ts`, `auth.config.ts`, `login/`, `register/`).
- `app/doc`, `app/changelog`: вспомогательные страницы.
- `components/`: UI: `chat.tsx`, сообщения, ввод, артефакты и др.
- `lib/ai`: провайдеры/модели (`providers.ts`, `models.ts`).
- `lib/db`: `schema.ts`, `queries.ts`, `migrate.ts`, `utils.ts` (Drizzle, Postgres).
- `tests/`: Playwright (`e2e`, `routes`).
- Корень: `biome.jsonc`, `.eslintrc.json`, `playwright.config.ts`, `next.config.js`.

## Команды (pnpm)
- `pnpm dev` — локальный запуск (Turbo), `http://localhost:3000`.
- `pnpm build` / `pnpm start` — сборка и прод‑сервер.
- `pnpm test` — Playwright (поднимает dev‑сервер, health‑check `/ping`).
- `pnpm lint`, `pnpm lint:fix`, `pnpm format` — проверка и форматирование.
- БД: `pnpm db:generate`, `pnpm db:migrate`, `pnpm db:studio`, `db:push|pull|check|up`.

## Аутентификация и middleware
- NextAuth с двумя Credentials: обычный и `guest` (создаёт гостя в БД).
- `middleware.ts`: CORS‑заголовки, `GET /ping`, редирект неаутентифицированных на `/api/auth/guest?redirectUrl=…`, обработка `x-forwarded-host` для Server Actions.

## База данных
- Таблицы: `User`, `Chat`, `Message_v2`, `Vote_v2`, `Document`, `Suggestion`, `Stream` (+ устаревшие сущности для миграции).
- `queries.ts`: CRUD чатов/сообщений/голосов, пагинация, удаление логов стримов и т.п.

## ИИ‑провайдеры
- Используется OpenRouter (`OPENROUTER_API_KEY`), набор моделей задан в `lib/ai/providers.ts` (в тестах — mock‑модели).

## Конфигурация и переменные
- Обязательные: `AUTH_SECRET`, `POSTGRES_URL`, `OPENROUTER_API_KEY`; опциональные: `PORT`, `MCP_BASE_URL`, `NEXTAUTH_URL`.
- `next.config.js`: `serverActions.allowedOrigins` для `avrora.click`, отключены type‑check и ESLint на сборке; `images.unoptimized: true`.

## Рекомендации
- Унифицировать CORS: в `middleware.ts` сейчас `*`, а в `next.config.js` — конкретный домен; лучше оставить список доверенных доменов.
- Включить проверку типов/ESLint в CI и/или прод‑сборке, добавить GitHub Actions (lint + test).
- Следить за миграциями Drizzle (`lib/db/migrations`), прогонять `pnpm db:migrate` локально.
- Принять Conventional Commits и шаблон PR с чек‑листом (lint/format/test/скриншоты для UI).

