# Repository Guidelines

Concise reference for contributing to Aurora 2. Source: Next.js App Router + TypeScript, Drizzle ORM, Tailwind, Biome, Vitest.

## Project Structure & Modules
```
app/              Route groups (auth, chat, admin, etc.)
components/       Reusable UI (Radix, tailwind) + Storybook
lib/              Domain logic, AI tools, DB helpers
hooks/            React hooks
scripts/          One‑off maintenance / bot / tunnel utilities
migrations/       Drizzle SQL migrations
public/           Static assets
docs/             Architecture & setup docs
```
Prefer placing new server logic in `lib/` and route handlers inside an appropriate `app/(group)/api/...` folder.

## Build, Dev & DB
- Install: `pnpm install`
- Dev server: `pnpm dev` (cleans port 3000 first)
- Production build: `pnpm build` (use `pnpm build:full` to run migrations + build)
- Migrations generate: `pnpm db:generate` then review in `migrations/`
- Apply migrations: `pnpm db:migrate` (TS script) or `pnpm db:push`
- Drizzle studio: `pnpm db:studio`

## Coding Style & Conventions
- TypeScript strict; prefer explicit return types for exported functions.
- Formatting & lint: `pnpm format` (Biome) and `pnpm lint` / `pnpm lint:fix`.
- Indentation: 2 spaces; avoid semicolons except where required by TS emit.
- Filenames: kebab-case for scripts (`init-avrora-interests.ts`), PascalCase for React components, snake_case not used.
- API route files: `route.ts`; colocate `schema.ts` when Zod validation exists.
- Environment config lives in `.env.local` (never commit). Access via `process.env.*` only in server code.

## Testing Guidelines
- Framework: Vitest (+ Playwright integration). No default `test` script—run directly: `pnpm vitest` (watch) or `pnpm vitest --run` (CI).
- Coverage: `pnpm vitest --coverage` (target ≥70% for new core logic).
- Test file naming: `*.test.ts` beside implementation or under `__tests__/` (prefer co-location).
- Use `describe` and clear, deterministic assertions; mock external APIs.

## Commit & Pull Requests
- Prefer Conventional Commits: `feat:`, `fix:`, `chore:`, `refactor:`, `docs:`, `perf:`, `test:`.
- Scope examples: `feat(chat): ...`, `fix(db): ...`.
- PRs must include: purpose, high-level changes, related issue link, any schema or ENV changes, screenshots for UI.
- Squash noisy WIP commits before merge.

## Security & Configuration
- Sensitive keys only in `.env.local`; rotate if leaked.
- Validate all request payloads with Zod in API routes (`schema.ts`).
- Avoid logging secrets; use structured logs in `logs/` if needed.

## Agent / Automation Notes
- Automated tools should honor Biome format before creating patches.
- Keep patches focused; do not modify unrelated route groups.
- When adding AI tool definitions, place under `lib/ai/tools/` with clear Zod schemas and minimal side effects.

## Architecture Overview
See `docs/ARCHITECTURE.md` for routing, auth, and data flow. New features: start with a small module in `lib/` + API endpoint, then integrate UI in `components/` and route group in `app/`.

