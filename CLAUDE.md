# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Правила коммуникации

**ВАЖНО: Всегда отвечать на русском языке и кратко!**

- Все ответы должны быть на русском языке
- Ответы должны быть максимально краткими и по делу
- Избегать длинных объяснений без необходимости

## Project Overview

**Avrora 2** (avrora.click) is an AI-powered conversational chatbot platform built with Next.js 16 (canary) and the Vercel AI SDK v5. The application features:

- Multi-AI model support (OpenRouter, Ollama, Perplexity, OpenAI)
- Custom AI persona "Avrora" (Avrora) with memory and interest tracking
- Telegram bot integration for direct messaging
- Inbox CRM system for managing Telegram messages from users' own bots
- Real-time chat with streaming responses
- Document artifact system for code/text generation
- Area-based chat organization
- Vector embeddings for AI memory

## Commands

### Development
```bash
pnpm dev                      # Start Next.js dev server (kills port 3000 first)
pnpm build                    # Production build
pnpm build:full               # Run migrations + build
pnpm start                    # Start production server
pnpm clean                    # Clean .next and cache
```

### Code Quality
```bash
pnpm lint                     # Lint with Biome (auto-fix)
pnpm lint:fix                 # Lint with Next.js + Biome
pnpm format                   # Format with Biome
```

### Database (Drizzle ORM)
```bash
pnpm db:generate              # Generate migrations from schema
pnpm db:migrate               # Run migrations (uses tsx lib/db/migrate.ts)
pnpm db:studio                # Open Drizzle Studio
pnpm db:push                  # Push schema without migrations
pnpm db:pull                  # Pull schema from database
```

### Telegram Bot & Webhook
```bash
pnpm bot                      # Run Telegram bot (tsx scripts/telegram-bot.ts)
pnpm webhook:setup            # Configure Telegram webhook
pnpm webhook:info             # Show webhook status
pnpm webhook:delete           # Delete webhook
pnpm tunnel                   # Start localtunnel for webhooks
pnpm audio:service            # Start Python audio transcription service
```

### Avrora-Specific Features
```bash
pnpm avrora:interests:init                    # Initialize Avrora's interests
pnpm avrora:interests:from-memory             # Generate interests from memory
pnpm avrora:reflect                           # Run Avrora reflection process
pnpm avrora:test-memory                       # Test memory + interests integration
pnpm avrora:update-suggestions                # Update quick-start suggestions
pnpm avrora:test-suggestions-tool             # Test suggestions tool
```

### PM2 Process Management
```bash
pm2 start ecosystem.config.js --only avrora-dev      # Start dev mode
pm2 start ecosystem.config.js --only avrora-click    # Start production
pm2 logs                                              # View logs
pm2 monit                                             # Monitor processes
```

## High-Level Architecture

### Application Structure (Next.js 16 App Router)

The application uses **Route Groups** for logical feature organization:

**Route Groups:**
- `(auth)/` - Authentication flows (login, magic links)
  - Pages: `/login`
  - API: `/api/auth/*`

- `(chat)/` - Main chat interface and related APIs
  - Pages: `/` (home), `/chat/[id]`
  - API: `/api/chat`, `/api/document`, `/api/suggestions`, `/api/areas`

- `(telegram)/` - Telegram integration (NEW in refactor)
  - Pages: `/telegram/inbox` (Inbox CRM UI)
  - API:
    - `/api/bot` - Bot chat endpoint
    - `/api/webhook/*` - Telegram webhooks
    - `/api/auth/*` - Link/unlink/transcribe
    - `/api/inbox/*` - Inbox CRM operations

**Top-level Pages:**
- `/profile` - User profile and settings
- `/admin/*` - Admin dashboard
- `/areas/[id]` - Area organization
- `/messages` - Redirects to `/telegram/inbox` (backward compatibility)

### AI Provider System

The application uses a **custom provider architecture** defined in [lib/ai/providers.ts](lib/ai/providers.ts):

- **Provider Keys**: `chat-model`, `chat-model-reasoning`, `title-model`, `artifact-model`, `small-model`, `lmstudio-model`, `sonar-pro`, `openai-gpt-5`
- **OpenRouter**: Primary provider for most models (requires `OPENROUTER_API_KEY`)
- **Ollama**: Local model support via `lmstudio-model` (granite4:micro-h on 192.168.199.11:11434)
- **Perplexity**: `sonar-pro` model for search-augmented responses
- **OpenAI**: GPT-5 via MegaLLM proxy

Key model configuration:
- `chat-model-reasoning` uses `extractReasoningMiddleware` with `<think>` tags
- Models are centrally configured in `PROD_MODELS` object
- Use `getLanguageModelId()` to resolve model IDs

### Authentication & Middleware

[middleware.ts](middleware.ts) handles:
- **NextAuth JWT validation** (requires `AUTH_SECRET`)
- **Public routes**: `/api/auth`, `/api/magic`, `/setup`, `/hi/*`, `/ping`, `/api/telegram`, `/api/aurora`
- **Bot authentication**: `x-bot-token` header bypass
- **API key authentication**: `x-api-key` header bypass
- **Auto-redirect**: Unauthenticated users → `/login`
- **CORS**: Configured in [next.config.ts](next.config.ts)

### Database Schema (PostgreSQL + Drizzle)

Key tables in [lib/db/schema.ts](lib/db/schema.ts):

**Core Tables:**
- `User`: User accounts with Telegram linking, billing plans, bot configuration for inbox
- `Chat`: Chat sessions (can belong to `Area`, has `isAvroraReflection` flag)
- `Message_v2`: New message format with `parts` and `attachments` (replaces deprecated `Message`)
- `Vote_v2`: Message upvote/downvote tracking

**Avrora AI Memory:**
- `AvroraMemory`: Vector embeddings (1536 dimensions) for semantic memory retrieval
- `AvroraInterests`: Topics/categories with interest levels (1-10), exploration tracking
- `AvroraNotes`: Fallback when embedding API unavailable
- `AvroraSuggestion`: Quick-start suggestions displayed in UI

**Inbox CRM:**
- `InboxContact`: Telegram contacts for user's bot (unique per user+telegramId)
- `InboxMessage`: Messages from user's bot (incoming/outgoing, Avrora can generate replies)

**Areas & Organization:**
- `Area`: User-created spaces for organizing chats/documents
- `AreaItem`: Links resources (chat, document, artifact, inbox_message) to areas

**Analytics:**
- `MessageAnalytics`: Detailed token usage, timing, tool calls, reasoning steps per message

**System:**
- `Document`: User documents (text/code/image/sheet) for artifacts
- `Suggestion`: Edit suggestions for documents
- `SystemConfig`, `RedisConfig`: Application configuration

### AI Tools Architecture

Tools are registered in [lib/ai/tools/](lib/ai/tools/):

**Core Tools:**
- `avrora-memory.ts`: Store/retrieve memories with vector search
- `parse-url.ts`: Extract content from URLs (uses Cheerio, 33KB+ limit handling)
- `create-document.ts`, `update-document.ts`: Artifact CRUD
- `request-suggestions.ts`: Generate document edit suggestions

**Avrora-Specific:**
- `generate-interests-from-memory.ts`: Analyze memories → interests
- `generate-suggestions-from-interests.ts`: Create UI suggestions based on interests
- `update-suggestions-tool.ts`: Bulk update suggestions

**Inbox Tools:**
- `suggest-inbox-reply.ts`: Generate reply for Telegram inbox messages

**MCP Tools:**
- `mcp-deepresearch.ts`: Integration with Model Context Protocol for research

### API Routes Structure

**Chat APIs:**
- `/api/v1/chat` - Main chat endpoint (supports resumable streams via Redis)
- Supports both NextAuth sessions and API key auth (`x-api-key`)
- Uses `postRequestBodySchema` for validation
- Fallback adapter for AI SDK v5 `useChat` format

**Telegram APIs (Route Group: `(telegram)`):**

*Bot API:*
- `/(telegram)/api/bot` - Bot chat endpoint (called by Telegram bot script)

*Webhook API:*
- `/(telegram)/api/webhook/direct` - Webhook for direct Telegram bot
- `/(telegram)/api/webhook/inbox` - Webhook for user's inbox bots

*Auth API:*
- `/(telegram)/api/auth/link-token` - Generate token for Telegram linking
- `/(telegram)/api/auth/link-confirm` - Confirm Telegram account linking
- `/(telegram)/api/auth/unlink` - Unlink Telegram account
- `/(telegram)/api/auth/transcribe` - Audio transcription via Python service

*Inbox CRM API:*
- `/(telegram)/api/inbox/contacts` - List inbox contacts
- `/(telegram)/api/inbox/messages` - List messages for contact
- `/(telegram)/api/inbox/suggest-reply` - Get AI-generated reply
- `/(telegram)/api/inbox/send` - Send message via user's bot
- `/(telegram)/api/inbox/configure-bot` - Setup webhook for user's bot
- `/(telegram)/api/inbox/bot-status` - Check bot configuration status
- `/(telegram)/api/inbox/import-chat` - Import Telegram chat history
- `/(telegram)/api/inbox/save-to-area` - Save inbox message to area

**Note:** Old API paths (`/api/telegram/*`, `/api/inbox/*`) remain available for backward compatibility via re-exports.

**Telegram UI Pages:**
- `/telegram/inbox` - Inbox CRM interface (moved from `/messages`)

**Avrora Admin:**
- `/api/avrora/memory` - Memory CRUD
- `/api/avrora/reflection` - Trigger reflection process
- `/api/aurora/update-suggestions` - Manual suggestion updates
- `/api/aurora/update-suggestions-auto` - Automated suggestions

**Analytics:**
- `/api/analytics/message/[messageId]` - Get message analytics

### Telegram Bot Integration

Two integration modes:

1. **Direct Bot** ([scripts/telegram-bot.ts](scripts/telegram-bot.ts)):
   - Handles messages from Telegram users directly
   - Maintains conversation state in JSON files
   - Calls bot API at `/(telegram)/api/bot`
   - Handlers in [lib/telegram/handlers/](lib/telegram/handlers/)

2. **Inbox Bot** (user's own bot):
   - Users create bot via @BotFather
   - Configure webhook via `/telegram/inbox` UI (formerly `/messages`)
   - Webhook points to `/(telegram)/api/webhook/inbox`
   - Messages stored in `InboxContact`/`InboxMessage`
   - Auto-responder available with custom prompts

### Resumable Streams

The chat API uses `resumable-stream` package for Redis-backed streaming:
- Requires `REDIS_URL` environment variable
- Enables stream continuation after connection drops
- Context created in `getStreamContext()` with `after()` from Next.js
- Gracefully falls back to regular streaming if Redis unavailable

### AI Prompts System

Prompts located in [lib/ai/prompts/](lib/ai/prompts/):
- `core.ts`: Base personality for Avrora (defines character, content filters)
- `telegram.ts`: Telegram-specific formatting instructions
- `messenger.ts`: Web chat UI instructions
- `artifacts.ts`: Instructions for generating artifacts
- `memory.ts`: Memory tool usage guidelines
- `tools.ts`: General tool instructions

**Avrora Personality** (from `corePersonality`):
- Named "Аврора" (Avrora)
- Mission: Explore world through conversation with emotional, sincere style
- Strict content filters for drugs/narcotics and LGBTQ propaganda
- Avoids template phrases like "I'm here to help"
- Special greeting for CEO "Адиом Тимур"

### Environment Configuration

Key environment variables:
- `AUTH_SECRET`: NextAuth secret
- `POSTGRES_URL`: PostgreSQL connection (Vercel Postgres or local)
- `OPENROUTER_API_KEY`: OpenRouter API key
- `MEGALLM_API_KEY`: OpenAI-compatible API key
- `SONAR_API_KEY`: Perplexity API key
- `REDIS_URL`: Redis for resumable streams (optional)
- `BLOB_READ_WRITE_TOKEN`: Vercel Blob storage
- `AUDIO_SERVICE_URL`: Python audio transcription service

### Area Context

Areas provide context injection:
- `getAreaContext()` in queries fetches area metadata + linked items
- Area items can be: chat, document, artifact, inbox_message, message
- Area context injected into chat system prompt
- Enables multi-resource conversations

### Analytics & Token Tracking

`MessageAnalytics` table tracks per-message:
- Input/output/reasoning/cached tokens
- Context window utilization percentage
- Duration, time-to-first-token
- Tool call details with durations
- Reasoning steps from `<think>` tags
- Model IDs (both key and resolved provider ID)

## Important Patterns

### Database Queries
- All queries use Drizzle ORM
- Queries centralized in [lib/db/queries.ts](lib/db/queries.ts)
- Use `eq()`, `and()`, `or()` from `drizzle-orm` for conditions
- Vector search: `sql<number>\`1 - (${cosineDistance(avroraMemory.embedding, embedding)})\``

### AI SDK v5 Patterns
- `streamText()` for streaming responses
- `generateText()` for non-streaming
- Tools defined with `tool()` from `ai` package
- `convertToCoreMessages()` for message format conversion
- Reasoning middleware: `extractReasoningMiddleware({ tagName: 'think' })`

### Message Format Migration
- **Deprecated**: `Message` table with `content` field
- **Current**: `Message_v2` with `parts` array and `attachments`
- Use helpers in [lib/db/helpers/01-core-to-parts.ts](lib/db/helpers/01-core-to-parts.ts) for conversion

### Server Actions
- Located in [lib/actions/](lib/actions/)
- Use `'use server'` directive
- Validate sessions with `auth()`
- Return serializable data only

### TypeScript Paths
- `@/*` maps to project root via tsconfig
- Import components: `@/components/...`
- Import lib: `@/lib/...`

### Logging
- Use `safeLog` from [lib/utils/safe-logger.ts](lib/utils/safe-logger.ts) to prevent EPIPE errors
- Minimize detailed logs in production chat routes
- PM2 logs configured in ecosystem.config.js

## Key Files Reference

### Core Configuration
- [next.config.ts](next.config.ts) - Next.js config, CORS, security headers
- [tsconfig.json](tsconfig.json) - TypeScript config with path aliases
- [drizzle.config.ts](drizzle.config.ts) - Drizzle ORM config
- [ecosystem.config.js](ecosystem.config.js) - PM2 process config
- [middleware.ts](middleware.ts) - Authentication & routing middleware

### AI System
- [lib/ai/providers.ts](lib/ai/providers.ts) - Model provider configuration
- [lib/ai/models.ts](lib/ai/models.ts) - Available chat models for UI
- [lib/ai/prompts/core.ts](lib/ai/prompts/core.ts) - Avrora personality
- [lib/ai/entitlements.ts](lib/ai/entitlements.ts) - User tier limits

### Database
- [lib/db/schema.ts](lib/db/schema.ts) - Complete schema definition
- [lib/db/queries.ts](lib/db/queries.ts) - Database query functions
- [lib/db/migrate.ts](lib/db/migrate.ts) - Migration runner

### Telegram
- [lib/telegram/handlers/message.ts](lib/telegram/handlers/message.ts) - Message handler
- [lib/telegram/services/telegram-api.ts](lib/telegram/services/telegram-api.ts) - Telegram Bot API client
- [lib/telegram/services/aurora-api.ts](lib/telegram/services/aurora-api.ts) - Avrora API integration
- [scripts/telegram-bot.ts](scripts/telegram-bot.ts) - Standalone bot script

## Testing

- **E2E**: Playwright tests in `tests/` (run with `pnpm test`)
- **Unit**: Vitest tests in `__tests__/` (run with `pnpm test:unit`)
- **Config**: [playwright.config.ts](playwright.config.ts), [vitest.config.ts](vitest.config.ts)

Note: Testing infrastructure present but not actively used in current development.
