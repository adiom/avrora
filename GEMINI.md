# Project Overview

This is a Next.js AI Chatbot template built with the Vercel AI SDK. It uses Neon Serverless Postgres for data persistence and Auth.js for authentication. The default model is xAI's `grok-2-1212`, but it can be switched to others like OpenAI. The application features a chat interface that may use Pyodide to run Python code in the browser.

# Building and Running

## Prerequisites

- Node.js (with pnpm)
- Vercel CLI

## Environment Variables

Copy the `.env.example` file to `.env.local` and fill in the required environment variables:

```
AUTH_SECRET=
POSTGRES_URL=
OPENROUTER_API_KEY=
NEXTAUTH_URL=https://yourdomain.com
# или для локальной разработки:
# NEXTAUTH_URL=http://localhost:3000
```

## Installation

```bash
pnpm install
```

## Running the Development Server

```bash
pnpm dev
```

The application will be available at `http://localhost:3000`.

## Building for Production

```bash
pnpm build
```

## Running in Production

```bash
pnpm start
```

# Testing

The project uses Playwright for end-to-end testing and Vitest for unit testing.

## Running Playwright Tests

```bash
pnpm test
```

## Running Vitest Tests

```bash
pnpm test:setup
```

# Development Conventions

## Linting and Formatting

The project uses Biome and ESLint for linting and formatting.

- To lint the code, run `pnpm lint`.
- To format the code, run `pnpm format`.

## Database Migrations

The project uses Drizzle ORM for database migrations.

- To generate a new migration, run `pnpm db:generate`.
- To apply migrations, run `pnpm db:migrate`.
