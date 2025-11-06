name: Avrora Click
version: 1.0.3
schema: v1
rules:
  - >
    # Rules for Working with avrora.click Codebase

    В ЭТОМ ТЕКСТЕ 
ЗДЕСЬ МОГУТ БЫТЬ ОШИБКИ!! ПРОЕКТ ПОКА ГОТОВИТСЯ

    ## Project Overview


    `avrora.click` is an AI-powered chatbot application built with Next.js 16, the AI SDK v5, and features a Telegram integration. The application provides conversational AI capabilities through OpenRouter models, with a custom "Avrora" AI persona, an Inbox CRM for managing Telegram messages, and memory/interest tracking features.


    ## Technology Stack

- **Frontend**: Next.js 16 App Router, React 19 RC, Tailwind CSS, shadcn/ui (Radix UI primitives)
- **Backend**: Next.js API Routes + Server Actions
- **AI**: Vercel AI SDK v5, OpenRouter for model access, LM Studio, Perplexity Sonar, ollama
- **Database**: PostgreSQL (Vercel Postgres), Drizzle ORM
- **Storage**: Vercel Blob for file uploads
- **Auth**: NextAuth v5 (beta.25)
- **Testing**: -
- **Code Quality**: Biome + ESLint

## Documentation

- [Vercel AI SDK v5 docs](https://ai-sdk.dev/llms.txt)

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
  areas/               # Chat areas feature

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
2. Connects bot in Avrora at `/messages`
3. Webhook configured to Avrora API
4. All bot messages stored in `InboxMessage` table
5. UI at `/messages` provides unified inbox interface
6. Avrora can generate reply suggestions
7. Auto-responder available with custom prompts


    ## Core Concepts


    ### 1. Chat System

(пока не дописал)

    ### 2. Artifacts System

(переделываю)

    ### 3. Database Schema

нужно заполнить

    ### 4. AI Models

нужно заполнить



    ### AI Integration


не написал

    ### Artifact Handling

не написал

    ### Database Operations


    ## Common Tasks


    ### Adding a New Feature


    Делаю новый /v2/api/chat вместо /api/chat 


    ### Modifying AI Behavior



    ### Working with Artifacts

    ## Important Patterns and Conventions


    1. Use TypeScript throughout the codebase

    2. Follow React component conventions with proper props typing

    3. Use Drizzle ORM for database operations

    4. Use the AI SDK v5 for model interactions



    ## Appendix: Key Files Reference


    - `lib/db/schema.ts`: Database schema definitions

    - `lib/db/queries.ts`: Database query functions

    - `lib/ai/providers.ts`: AI model providers configuration

    - `lib/ai/prompts.ts`: System prompts for AI models

    - `lib/artifacts/server.ts`: Artifact handling utilities

    - `components/artifact.tsx`: Main artifact component

    - `components/chat.tsx`: Main chat interface component
models:
дописать

context:
  - provider: currentFile
  - provider: diff
  - provider: file
  - provider: open
  - provider: codebase
  - provider: problems
  - provider: url
