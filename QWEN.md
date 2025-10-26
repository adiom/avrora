# Aurora-2 AI Chatbot Project

## Project Overview

Aurora-2 is an advanced AI chatbot application built with Next.js 15 and the AI SDK. It's a free, open-source template that helps build powerful chatbot applications with a focus on Russian-speaking users (as evident from the Russian interface text). The project is built on the Chat SDK template by Vercel and includes advanced features like database persistence, authentication, and multi-platform integration (including Telegram bot support).

### Key Technologies & Architecture

- **Framework**: Next.js 15 (App Router) with React 19
- **AI SDK**: Uses AI SDK 5.0 with support for multiple providers (OpenAI, Anthropic, Google, xAI, OpenRouter)
- **Database**: PostgreSQL with Neon Serverless and Drizzle ORM for schema management
- **Authentication**: Auth.js (NextAuth.js) for secure authentication
- **UI Components**: shadcn/ui with Tailwind CSS and Radix UI primitives
- **File Storage**: Vercel Blob for efficient file storage
- **Styling**: Tailwind CSS with custom theme
- **Type Safety**: TypeScript with comprehensive type definitions
- **Package Manager**: pnpm

### Core Features

1. **Advanced Chat Interface**: Modern chatbot UI with message history, streaming responses, and tool integration
2. **Multi-Model Support**: Integration with various AI providers including xAI (default), OpenAI, Anthropic, and others
3. **Data Persistence**: Chat history and user data saved in PostgreSQL database
4. **Authentication System**: Secure auth with magic link support
5. **File Attachments**: Support for file uploads and processing in chats
6. **Telegram Integration**: Full-featured Telegram bot with bidirectional messaging
7. **Inbox System**: Manage incoming messages from multiple platforms
8. **Digital Memory**: Aurora's own memory system (AvroraMemory) for learning and personalization
9. **Interest Tracking**: System to track and evolve Aurora's interests over time
10. **Analytics**: Detailed message analytics including token usage, response times, and tool calls
11. **Rooms Feature**: Organize resources (chats, documents, artifacts) into thematic rooms
12. **Dark/Light Theme**: System theme switching support

### Database Schema

The application uses PostgreSQL with a comprehensive schema including:
- User management with billing and Telegram integration
- Chat and message storage (with both legacy and v2 schemas for AI SDK 5 compatibility)
- Telegram link tokens for account linking
- Document storage with different content types
- Suggestion system for document improvements
- Room organization system
- Aurora-specific features like memory, interests, and inbox system
- Message analytics with detailed token and timing information

## Building and Running

### Prerequisites
- Node.js (latest LTS recommended)
- pnpm package manager
- PostgreSQL database (local or cloud-based)
- API keys for desired AI providers

### Installation

1. Install dependencies:
```bash
pnpm install
```

2. Set up environment variables:
```bash
cp .env.example .env.local
```

3. Configure required environment variables:
```bash
AUTH_SECRET=generate-a-strong-random-string
POSTGRES_URL=postgres://user:password@host:5432/database
OPENROUTER_API_KEY=your_openrouter_api_key
```

### Development Commands

- **Run development server**: `pnpm dev`
- **Build for production**: `pnpm build`
- **Run full build with migrations**: `pnpm build:full`
- **Run tests**: `pnpm test`
- **Start production server**: `pnpm start`
- **Database management**:
  - Generate migrations: `pnpm db:generate`
  - Run migrations: `pnpm db:migrate`
  - Open Drizzle Studio: `pnpm db:studio`
  - Pull schema: `pnpm db:pull`
- **Telegram bot**: `pnpm bot`
- **Run linter**: `pnpm lint`
- **Format code**: `pnpm format`

### Telegram Bot Integration

To run the Telegram bot:
```bash
TELEGRAM_BOT_TOKEN=your_bot_token BOT_TOKEN=shared_secret_token pnpm bot
```

## Development Conventions

### Code Structure
- `/app` - Next.js App Router pages and layouts
- `/components` - Reusable React components and UI primitives
- `/lib` - Shared utilities, database helpers, and core functions
- `/hooks` - Custom React hooks
- `/scripts` - Utility scripts and bot implementations
- `/public` - Static assets
- `/__tests__` - Test files

### Database Migrations
The project uses Drizzle ORM for database schema management. Migrations are stored in `/lib/db/migrations` and can be managed using the pnpm scripts mentioned above.

### AI SDK 5 Migration
The project has been successfully migrated from AI SDK 4.x to 5.x, including bidirectional conversion functions to handle legacy message data stored in the database. This allows the application to work with both old and new message formats during the transition period.

### Testing
The project includes Playwright tests for end-to-end testing and uses various testing tools for different aspects of the application.

### Environment Configuration
The application supports multiple environments with different configurations for development, testing, and production. CORS settings are configured differently based on the environment.

## Special Features

### Aurora Memory System
The project includes a sophisticated memory system that allows Aurora to retain information, form insights, recognize patterns, and make decisions based on past interactions. This system includes:
- Categorization of memory types (insight, pattern, knowledge, decision, reflection)
- Importance scoring and tagging system
- Embedding support for semantic search

### Interest Evolution
Aurora can track and evolve its interests over time, recording exploration statistics and related topics to provide more personalized and relevant responses.

### Analytics and Monitoring
Detailed analytics are collected for each message including token usage, response times, tool calls, and model-specific data to help optimize performance and costs.

### Multi-Platform Inbox
The application includes an inbox system to manage incoming messages from multiple platforms, with auto-reply capabilities and integration with the Aurora AI for automated responses.