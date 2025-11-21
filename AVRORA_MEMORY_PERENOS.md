# Перенос модуля памяти Avrora (draft)

Этот документ описывает план выделения модуля «память Avrora» из текущего приложения в отдельный пакет/проект. Реализацию сделаем поэтапно; здесь — структура, риски и конкретные шаги.

## Цели
- Изолировать UI, типы и клиентские вызовы от приложения.
- Свести зависимости к публичному API без импортов из `lib/db/...`.
- Упростить повторное использование и возможный вынос в отдельный сервис.

## Текущее состояние (точки входа)
- Страница: `app/avrora/memory/page.tsx`
- API: `app/api/avrora/memory/route.ts`
- Компоненты UI:
  - `components/avrora/memory-card.tsx`
  - `components/avrora/memory-filters.tsx`
  - `components/avrora/stats-dashboard.tsx`
  - `components/avrora/tag-cloud.tsx`
- Зависимости на БД/типы: `lib/db/schema.ts` (`AvroraMemory`) и `lib/db/queries.ts` (`MemoryCategory`, `MemoryStats`, CRUD)
- Генерация эмбеддингов: `lib/ai/embeddings.ts`

## Варианты выделения
1) Monorepo‑пакет `packages/avrora-memory` (рекомендуется как этап 1)
   - Внутри: DTO типы, UI‑компоненты, API‑клиент, хуки.
   - Серверный API остаётся в текущем приложении.
2) Два пакета: `avrora-memory-core` (типы + клиент) и `avrora-memory-ui` (компоненты).
3) Отдельный сервис (этап 2+): вынести `/api/avrora/memory` в автономный сервис; фронт использует REST/GraphQL.

## Рекомендуемая архитектура (этап 1)
- Пакет `packages/avrora-memory`:
  - `types.ts`: DTO — `Memory`, `MemoryCategory`, `MemoryStats` (без прямой зависимости от `lib/db`).
  - `ui/`: перенос существующих UI компонентов с заменой импортов типов на DTO из пакета.
  - `client.ts`: обёртка над API (`listMemories`, `getStats`, `deleteMemory`), с `baseUrl`.
  - `hooks.ts`: `useMemoryList(selectedCategory, orderBy)`, `useDeleteMemory()` поверх `client`.
  - `index.ts`: публичные экспорты пакета.
- В приложении:
  - Страница `app/avrora/memory/page.tsx` переподключается к пакету (компоненты + хуки/клиент).
  - API продолжает работать, но возвращает DTO, а не БД‑модели.

## Изменения на сервере
- В `app/api/avrora/memory/route.ts` добавить маппинг БД → DTO:
  - AvroraMemory → Memory (ограничить поля публичными, выровнять имена).
  - Возвращать строго определённые структуры без лишних внутренних полей.
- `auth` и `generateEmbedding` остаются на стороне приложения.

## Структура нового пакета
- `packages/avrora-memory/`
  - `src/types.ts` — DTO типы.
  - `src/ui/MemoryCard.tsx`
  - `src/ui/MemoryFilters.tsx`
  - `src/ui/StatsDashboard.tsx`
  - `src/ui/TagCloud.tsx`
  - `src/client.ts` — REST‑клиент.
  - `src/hooks.ts` — хуки для загрузки/удаления.
  - `index.ts` — публичные экспорты.

## План миграции (шаги)
1) Создать `packages/avrora-memory` с `types`, `ui`, `client`, `hooks` и `index`.
2) Перенести компоненты из `components/avrora/...` в пакет; заменить типы на DTO.
3) Обновить `app/avrora/memory/page.tsx` на использование пакета (хуки/клиент/компоненты).
4) В `route.ts` добавить преобразование БД → DTO, выровнять ответы API под `client`.
5) Пройтись по проекту и убрать прямые импорты типов/квери из `lib/db/...` в UI.
6) Smoke‑тест: список, фильтры, удаление, статистика.

## Риски и зависимости
- Тесная связь UI с типами из `lib/db/...`: потребуются DTO и адаптеры.
- Совместимость API ответов: фиксируем контракт и обновляем потребителей.
- Внешние зависимости: `auth`, `embeddings` останутся внутри приложения (на этапе 1).

## Этап 2 (опционально)
- Вынести серверную логику (API + queries + schema + миграции) в отдельный сервис/пакет.
- Добавить SDK клиента и/или OpenAPI/GraphQL спецификацию.

## Минимальные задачи для старта (MVP)
- [ ] Скелет пакета `packages/avrora-memory` с `types` и `ui`.
- [ ] Реализация `client.ts` (`listMemories`, `getStats`, `deleteMemory`).
- [ ] Хук `useMemoryList` и интеграция в страницу.
- [ ] DTO‑маппинг в `route.ts`.

---
Статус: документ подготовлен, реализацию выполним позже по согласованию.
