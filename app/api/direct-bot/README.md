# Direct Bot (@avrora_bot)

This directory contains all API routes for the **main Aurora Telegram bot** (@avrora_bot).

## What is the Direct Bot?

The Direct Bot is the primary Aurora bot that users interact with directly in Telegram. When users link their Telegram account to their Aurora profile, they can:
- Send messages to @avrora_bot
- Have those messages create chats in their Aurora account
- Get AI responses directly in Telegram

## Directory Structure

```
direct-bot/
├── api/
│   ├── chat/          # Main chat endpoint for Direct Bot
│   │   └── route.ts   # POST handler for Telegram messages
│   ├── webhook/       # Telegram webhook receiver
│   │   └── route.ts   # POST handler for Telegram webhook updates
│   └── auth/          # Authentication endpoints
│       ├── link-token/      # Generate token for linking Telegram
│       ├── link-confirm/    # Confirm Telegram account link
│       ├── unlink/          # Unlink Telegram account
│       └── transcribe/      # Audio transcription
└── README.md          # This file
```

## API Endpoints

### Chat API
- **Path**: `/api/direct-bot/chat`
- **Method**: POST
- **Purpose**: Processes messages from the Direct Bot and returns AI responses
- **Authentication**: Bot token via `x-bot-token` header
- **Request Body**:
  ```typescript
  {
    id: string;              // Chat ID
    message: UIMessage;      // User message with parts
    selectedChatModel?: string;
    selectedVisibilityType?: 'private' | 'public';
  }
  ```

### Webhook API
- **Path**: `/api/direct-bot/webhook`
- **Method**: POST
- **Purpose**: Receives updates from Telegram for @avrora_bot
- **Authentication**: Telegram validates webhook URL
- **Handled Update Types**: message, callback_query

### Authentication APIs

#### Link Token
- **Path**: `/api/direct-bot/auth/link-token`
- **Method**: POST
- **Purpose**: Generates a unique token for linking Telegram account
- **Authentication**: NextAuth session required

#### Link Confirm
- **Path**: `/api/direct-bot/auth/link-confirm`
- **Method**: POST
- **Purpose**: Confirms Telegram account link using token
- **Request Body**:
  ```typescript
  {
    token: string;       // Token from /link-token
    telegramId: string;  // User's Telegram ID
  }
  ```

#### Unlink
- **Path**: `/api/direct-bot/auth/unlink`
- **Method**: POST
- **Purpose**: Unlinks Telegram account from Aurora profile
- **Authentication**: NextAuth session required

#### Transcribe
- **Path**: `/api/direct-bot/auth/transcribe`
- **Method**: POST
- **Purpose**: Transcribes audio messages from Telegram
- **Authentication**: NextAuth session required

## User Flow

1. **Link Account**:
   - User visits Aurora profile
   - Clicks "Link Telegram"
   - Gets a unique token (via `/api/direct-bot/auth/link-token`)
   - Sends `/link <token>` to @avrora_bot in Telegram
   - Bot calls `/api/direct-bot/auth/link-confirm` to verify and link

2. **Send Message**:
   - User sends message to @avrora_bot in Telegram
   - Telegram sends update to `/api/direct-bot/webhook`
   - Webhook creates chat and forwards to `/api/direct-bot/chat`
   - Chat API processes message and returns AI response
   - Bot sends response back to user in Telegram

3. **Unlink Account**:
   - User visits Aurora profile
   - Clicks "Unlink Telegram"
   - Calls `/api/direct-bot/auth/unlink`
   - Telegram account is disconnected

## Related Code

- **Bot Handlers**: `lib/telegram/handlers/`
- **Telegram API Client**: `lib/telegram/services/telegram-api.ts`
- **State Management**: `lib/telegram/services/state.ts`
- **Standalone Bot Script**: `scripts/telegram-bot.ts`

## Environment Variables

- `TELEGRAM_BOT_TOKEN` - Token for @avrora_bot from @BotFather
- `BOT_TOKEN` - Alternative token for authentication
- `NEXT_PUBLIC_APP_URL` - Base URL for webhook setup

## Related Components

- Profile Telegram Link UI: `components/profile/telegram-link.tsx`

## Backward Compatibility

Old paths are redirected via `next.config.ts`:
- `/api/telegram/webhook` → `/api/direct-bot/webhook`
- `/api/telegram/link-token` → `/api/direct-bot/auth/link-token`
- `/api/telegram/link-confirm` → `/api/direct-bot/auth/link-confirm`
- `/api/telegram/unlink` → `/api/direct-bot/auth/unlink`
- `/api/telegram/transcribe` → `/api/direct-bot/auth/transcribe`
