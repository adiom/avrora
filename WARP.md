# WARP.md

This file provides guidance to WARP (warp.dev) when working with code in this repository.

## Project Overview

Aurora-2 (@canfly/aurora-2) is an AI-powered chatbot application built with Next.js 16, the AI SDK v5, and features a Telegram integration. The application provides conversational AI capabilities through OpenRouter models, with a custom "Avrora" AI persona, an Inbox CRM for managing Telegram messages, and memory/interest tracking features.

## Essential Commands

### Development
- `pnpm install` — Install dependencies (uses pnpm 10.19.0)
- `pnpm dev` — Start development server on port 3000 (automatically kills existing process on 3000)
- `pnpm build` — Production build
- `pnpm build:full` — Run migrations and build
- `pnpm start` — Start production server

### Code Quality
- `pnpm lint` — Run Next.js ESLint and Biome linter (auto-fix enabled)
- `pnpm lint:fix` — Fix linting issues with auto-fix
- `pnpm format` — Format code with Biome

### Testing
- `pnpm test` — Run Playwright e2e tests (sets PLAYWRIGHT=True)
- `pnpm test:watch` — Run Vitest in watch mode
- `pnpm test:setup` — Run setup tests with Vitest
- Single test: `pnpm exec playwright test tests/example.spec.ts`
- Debug test: `pnpm exec playwright test --debug`

### Database (Drizzle + PostgreSQL)
- `pnpm db:migrate` — Apply migrations (runs `tsx lib/db/migrate.ts`)
- `pnpm db:generate` — Generate migrations from schema
- `pnpm db:studio` — Open Drizzle Studio
- `pnpm db:push` — Push schema to database
- `pnpm db:check` — Check migrations

### Telegram Bot
- `pnpm bot` — Run Telegram bot service (uses `tsx scripts/telegram-bot.ts`)
- `pnpm webhook:setup` — Configure Telegram webhook
- `pnpm webhook:info` — Get webhook info
- `pnpm webhook:delete` — Delete webhook

### Avrora-Specific
- `pnpm avrora:interests:init` — Initialize Avrora interests
- `pnpm avrora:reflect` — Run Avrora reflection
- `pnpm avrora:test-memory` — Test memory/interests system

## Architecture

### Tech Stack
- **Frontend**: Next.js 16 App Router, React 19 RC, Tailwind CSS, shadcn/ui (Radix UI primitives)
- **Backend**: Next.js API Routes + Server Actions
- **AI**: Vercel AI SDK v5, OpenRouter for model access, custom provider system
- **Database**: PostgreSQL (Vercel Postgres), Drizzle ORM
- **Storage**: Vercel Blob for file uploads
- **Auth**: NextAuth v5 (beta.25)
- **Testing**: Playwright (e2e), Vitest (unit/integration)
- **Code Quality**: Biome + ESLint

### Directory Structure

```
app/                    # Next.js App Router
  (auth)/              # Auth pages (login)
  (chat)/              # Main chat interface
  api/                 # API routes
    inbox/             # Inbox CRM endpoints
    telegram/          # Telegram webhook endpoints
    aurora/            # Avrora-specific APIs
    avrora/            # Avrora memory/reflection
  messages/            # Inbox CRM UI
  profile/             # User profile and memory
  avrora/              # Avrora admin pages (logs, interests, memory)
  rooms/               # Chat rooms feature

components/            # React components (PascalCase)
  ui/                  # shadcn/ui components
  chat/                # Chat-related components
  auth/                # Authentication components
  
lib/                   # Core business logic
  ai/                  # AI-related modules
    tools/             # AI tools (avrora-memory, parse-url, etc.)
    prompts/           # System prompts
    providers.ts       # Model provider configuration
    models.ts          # Available chat models
  db/                  # Database layer
    schema.ts          # Drizzle schema definitions
    queries.ts         # Database queries
    migrate.ts         # Migration runner
  telegram/            # Telegram bot logic
  actions/             # Server actions
  
hooks/                 # React hooks (useX pattern)
scripts/               # Utility scripts
tests/                 # Playwright e2e tests
__tests__/             # Vitest unit tests
public/                # Static assets
markdown/              # Documentation files
```

### Key Architectural Patterns

#### AI Provider System
The application uses a custom provider system (`lib/ai/providers.ts`) with multiple models:
- `chat-model`: Main chat model (openai/gpt-5-mini)
- `chat-model-reasoning`: Reasoning model with `<think>` tag extraction (openai/o4-mini-high)
- `title-model`: For generating chat titles (openai/gpt-5-nano)
- `artifact-model`: For artifact generation (openai/gpt-5-mini)
- `small-model`: Lightweight model (google/gemini-2.5-flash-image-preview)
- `lmstudio-model`: Local Ollama model (granite4:micro-h)

All models are accessed through OpenRouter except `lmstudio-model` which uses local Ollama.

#### AI Tools Architecture
Tools are defined in `lib/ai/tools/` and include:
- `avrora-memory.ts`: Memory management for Avrora persona
- `parse-url.ts`: URL parsing and content extraction (33KB+)
- `generate-interests-from-memory.ts`: Interest generation from conversation history
- `suggest-inbox-reply.ts`: Generate replies for Inbox messages
- `create-document.ts`, `update-document.ts`: Document management
- `request-suggestions.ts`: Get document edit suggestions

#### Database Schema (Drizzle)
Key tables in `lib/db/schema.ts`:
- `User`: User accounts with Telegram integration, billing, auto-reply settings
- `Chat`: Chat sessions with visibility and reflection flags
- `Message_v2`: Chat messages (new format with parts/attachments)
- `TelegramLinkToken`: Magic link tokens for Telegram auth
- `Document`: User documents for editing
- `InboxContact`, `InboxMessage`: Telegram Inbox CRM
- `AvroraMemory`, `AvroraInterest`: Avrora's memory and interest tracking

#### Authentication & Middleware
`middleware.ts` handles:
- NextAuth JWT token validation
- Public routes: `/api/auth`, `/api/magic`, `/setup`, `/hi/*`, `/ping`
- Bot authentication via `x-bot-token` header
- API key authentication via `x-api-key` header
- Auto-redirect to `/login` for unauthenticated users
- CORS headers configured in `next.config.ts`

#### Inbox CRM System
Each user can connect their own Telegram bot:
1. User creates bot via @BotFather
2. Connects bot in Aurora at `/messages`
3. Webhook configured to Aurora API
4. All bot messages stored in `InboxMessage` table
5. UI at `/messages` provides unified inbox interface
6. Avrora can generate reply suggestions
7. Auto-responder available with custom prompts

## Coding Standards

### TypeScript
- **Strict mode enabled** in `tsconfig.json`
- **Avoid `any`**: Use proper types or `unknown` with type guards
- **Return types**: Always specify return types for functions
- **Readonly**: Use `readonly` for immutable parameters and constants
- **Path alias**: `@/*` maps to repository root

### Code Style (Biome)
- **Indentation**: 2 spaces
- **Line width**: 80 characters
- **Quotes**: Single quotes (JS/TS), double quotes (JSX)
- **Semicolons**: Always required
- **Trailing commas**: Always in objects/arrays
- **Arrow functions**: Always use parentheses

### Component Patterns
- **File naming**: `ComponentName.tsx` for React components
- **Hook naming**: `useSomething.ts` with `use` prefix
- **Server Components**: Default in App Router, use `'use client'` explicitly when needed
- **Server Actions**: Defined in `actions.ts` files, marked with `'use server'`

### Tailwind CSS
- Group classes: layout → spacing → typography → visual → effects
- Use `cn()` utility from `lib/utils.ts` for conditional classes
- Avoid magic numbers: extract to constants in `lib/config` or component-level constants

### Database Queries
- All queries use Drizzle ORM
- Use `db` instance from `lib/db/queries.ts`
- Migrations stored in `lib/db/migrations/`
- Never manual SQL — always through Drizzle query builder

## Environment Variables

Required in `.env.local`:
```bash
AUTH_SECRET=changeme-generate-a-strong-random-string
POSTGRES_URL=postgres://user:password@host:5432/database
OPENROUTER_API_KEY=your_openrouter_api_key
```

Optional:
```bash
PORT=3000
MCP_BASE_URL=http://localhost:8000  # MCP deep research tool
NEXT_PUBLIC_APP_URL=https://your-domain.com  # For Telegram webhooks
TELEGRAM_BOT_TOKEN=123:abc  # Bot token
BOT_TOKEN=shared-secret  # Bot API auth token
BOT_USER_ID=bot-user  # Bot user ID
```

## Testing Requirements

- **Happy path test** for every new component
- **Minimum 2 edge cases** per component
- **80% coverage target** for core modules
- Playwright tests in `tests/*.spec.ts`
- Vitest tests in `__tests__/*.test.ts(x)`
- Run `pnpm lint && pnpm test && pnpm build` before pushing

## Important Files

- `markdown/AGENTS.md` — Russian development guidelines (precedence over this file)
- `middleware.ts` — Auth and route protection
- `lib/ai/providers.ts` — Model configuration (single source of truth)
- `lib/db/schema.ts` — Database schema
- `biome.jsonc` — Code style rules
- `next.config.ts` — Next.js config with CORS settings
- `drizzle.config.ts` — Database migration config

## Deployment

- **Platform**: Vercel
- **Build command**: `pnpm build:full` (includes migrations)
- **TypeScript errors ignored during build** (`typescript.ignoreBuildErrors: true`)
- **Images unoptimized** for flexibility
- Server Actions allowedOrigins configured for `avrora.click`, `localhost`, custom domains

## Common Patterns

### Adding a New AI Tool
1. Create tool file in `lib/ai/tools/your-tool.ts`
2. Export tool definition compatible with AI SDK v5
3. Import and add to tools array in chat handler
4. Add any required database schema changes
5. Run `pnpm db:generate && pnpm db:migrate`
6. Write tests in `__tests__/`

### Creating a New API Route
1. Create route file: `app/api/your-route/route.ts`
2. Export named functions: `GET`, `POST`, `PUT`, `DELETE`
3. Use NextAuth for auth: `await auth()` from `@/lib/auth`
4. Return `NextResponse.json()` for JSON responses
5. Add CORS handling if needed (check `next.config.ts`)
6. Bot routes should check `x-bot-token` header

### Adding a Server Action
1. Create `actions.ts` in relevant app directory
2. Mark file with `'use server'` directive
3. Use `await auth()` for authentication
4. Return serializable data only (no functions/classes)
5. Handle errors with try-catch, return error objects
6. Call from client with `'use client'` components

## Avrora Persona

Avrora is the AI assistant persona with:
- Memory tracking via `AvroraMemory` table
- Interest modeling via `AvroraInterest` table  
- Reflection chats marked with `isAuroraReflection` flag
- System prompts in `lib/ai/prompts/`
- Memory tool in `lib/ai/tools/avrora-memory.ts`

Memory system:
- Conversations automatically analyzed for memories
- Interests extracted and scored
- Suggestions generated from interests
- Reflection sessions for self-improvement

## Telegram Bot Integration

Two integration modes:

1. **Personal bot per user** (Inbox CRM):
   - Each user configures their own bot
   - Webhook points to `/api/telegram/inbox/[userId]`
   - Messages stored in `InboxMessage` table
   - UI at `/messages` for management

2. **Shared bot** (legacy):
   - Single bot for all users
   - Authenticates via `x-bot-token` header
   - Uses `/api/chat` endpoint
   - Creates guest users if needed

Webhook setup: `pnpm webhook:setup`

## Known Issues & Considerations

- TypeScript build errors ignored in production (`ignoreBuildErrors: true`)
- React 19 RC used (some type warnings expected)
- Biome and ESLint both run (complementary rules)
- NextAuth v5 beta (API may change)
- Port 3000 automatically killed on dev start
- Magic link auth via short tokens at `/hi/[token]`

## Related Documentation

- `markdown/AGENTS.md` — Russian development guidelines (primary reference)
- `markdown/README.md` — Original template README
- `markdown/INBOX_SETUP.md` — Inbox CRM setup guide
- `markdown/TELEGRAM_IMPORT.md` — Telegram chat import instructions
- `markdown/SETUP_TESTING.md` — Testing setup
- `markdown/AI_SDK_5_MIGRATION.md` — AI SDK v5 migration notes
