# Inbox Bot (User's Own Bots)

This directory contains all API routes and UI for **user-created Telegram bots** used as an Inbox CRM system.

## What is the Inbox Bot?

The Inbox Bot feature allows Avrora users to:
- Create their own bot via @BotFather
- Configure that bot in Avrora to receive messages
- Manage incoming Telegram messages in a CRM-style interface
- Use AI to generate reply suggestions
- Send responses directly from the Avrora UI

This is separate from the Direct Bot (@avrora_bot) - these are **user-owned bots** for managing their own Telegram conversations.

## Directory Structure

```
inbox-bot/
├── api/
│   ├── webhook/
│   │   └── [userId]/    # Webhook receiver for user's bot
│   │       └── route.ts # POST handler for Telegram updates
│   └── crm/             # CRM management endpoints
│       ├── bot-status/      # Check bot configuration status
│       ├── configure-bot/   # Setup user's bot with webhook
│       ├── contacts/        # List contacts from inbox
│       ├── messages/        # List messages for contact
│       ├── send/            # Send message via user's bot
│       ├── suggest-reply/   # AI-generated reply suggestions
│       ├── import-chat/     # Import Telegram chat to Avrora
│       └── save-to-area/    # Save message to area
├── inbox/
│   └── page.tsx         # Main inbox UI
└── README.md            # This file
```

## API Endpoints

### Webhook API
- **Path**: `/api/inbox-bot/webhook/[userId]`
- **Method**: POST
- **Purpose**: Receives updates from user's Telegram bot
- **Authentication**: Telegram validates webhook URL
- **Handled Update Types**: message
- **Storage**: Messages stored in `InboxContact` and `InboxMessage` tables

### CRM APIs

#### Bot Status
- **Path**: `/api/inbox-bot/crm/bot-status`
- **Method**: GET
- **Purpose**: Checks if user has configured a bot
- **Authentication**: NextAuth session required
- **Response**:
  ```typescript
  {
    configured: boolean;
    botUsername?: string;
    webhookUrl?: string;
  }
  ```

#### Configure Bot
- **Path**: `/api/inbox-bot/crm/configure-bot`
- **Method**: POST
- **Purpose**: Setup user's bot with Avrora webhook
- **Authentication**: NextAuth session required
- **Request Body**:
  ```typescript
  {
    botToken: string;  // User's bot token from @BotFather
  }
  ```
- **Process**:
  1. Validates token with Telegram API
  2. Gets bot info (username, etc.)
  3. Sets webhook URL to `/api/inbox-bot/webhook/[userId]`
  4. Saves bot config to User table

#### Contacts
- **Path**: `/api/inbox-bot/crm/contacts`
- **Method**: GET
- **Purpose**: List all contacts who messaged user's bot
- **Authentication**: NextAuth session required
- **Response**: Array of `InboxContact` records

#### Messages
- **Path**: `/api/inbox-bot/crm/messages`
- **Query**: `?contactId=<id>`
- **Method**: GET
- **Purpose**: Get message thread with specific contact
- **Authentication**: NextAuth session required
- **Response**: Array of `InboxMessage` records

#### Send
- **Path**: `/api/inbox-bot/crm/send`
- **Method**: POST
- **Purpose**: Send message to contact via user's bot
- **Authentication**: NextAuth session required
- **Request Body**:
  ```typescript
  {
    contactId: string;  // InboxContact ID
    text: string;       // Message text
  }
  ```

#### Suggest Reply
- **Path**: `/api/inbox-bot/crm/suggest-reply`
- **Method**: POST
- **Purpose**: Generate AI reply suggestion based on conversation
- **Authentication**: NextAuth session required
- **Request Body**:
  ```typescript
  {
    contactId: string;   // InboxContact ID
    messageHistory: Array<{
      role: 'user' | 'assistant';
      content: string;
    }>;
  }
  ```

#### Import Chat
- **Path**: `/api/inbox-bot/crm/import-chat`
- **Method**: POST
- **Purpose**: Import inbox conversation into Avrora chat
- **Authentication**: NextAuth session required

#### Save to Area
- **Path**: `/api/inbox-bot/crm/save-to-area`
- **Method**: POST
- **Purpose**: Link inbox message to a area
- **Authentication**: NextAuth session required

## Database Schema

### InboxContact
Stores contacts who message user's bot:
```typescript
{
  id: string;
  userId: string;           // Avrora user who owns the bot
  telegramId: string;       // Contact's Telegram ID
  firstName?: string;
  lastName?: string;
  username?: string;
  lastMessageAt: Date;
  createdAt: Date;
}
```

### InboxMessage
Stores messages from user's bot:
```typescript
{
  id: string;
  contactId: string;        // Reference to InboxContact
  direction: 'incoming' | 'outgoing';
  text: string;
  telegramMessageId?: number;
  createdAt: Date;
}
```

## User Flow

1. **Configure Bot**:
   - User creates bot via @BotFather
   - Gets bot token
   - Opens `/inbox-bot/inbox` in Avrora
   - Enters bot token
   - System calls `/api/inbox-bot/crm/configure-bot`
   - Webhook is set up at `/api/inbox-bot/webhook/[userId]`

2. **Receive Message**:
   - Contact sends message to user's bot in Telegram
   - Telegram sends update to `/api/inbox-bot/webhook/[userId]`
   - System creates/updates `InboxContact` record
   - System saves `InboxMessage` record (direction: 'incoming')
   - User sees message in Avrora inbox UI

3. **Reply to Message**:
   - User opens message thread in Avrora
   - Optionally clicks "Suggest Reply" (AI generates suggestion)
   - User types/edits reply
   - Clicks "Send"
   - System calls `/api/inbox-bot/crm/send`
   - Message sent via Telegram Bot API
   - System saves `InboxMessage` record (direction: 'outgoing')

4. **Import to Chat**:
   - User clicks "Import to Chat" button
   - System calls `/api/inbox-bot/crm/import-chat`
   - Conversation imported as Avrora chat
   - Can continue conversation with AI

## Related Code

- **UI Components**: `components/inbox/`
- **Server Actions**: `lib/actions/telegram-webhook.ts`
- **Database Queries**: `lib/db/queries.ts` (inbox-related functions)
- **Admin Monitoring**: `app/admin/webhooks/` and `app/admin/components/webhook-manager.tsx`

## Environment Variables

- `NEXT_PUBLIC_APP_URL` - Base URL for webhook setup
- Each user has their own bot token stored in `User.telegramBotToken`

## Admin Features

Admin users can monitor all inbox bots via `/admin/webhooks`:
- View all configured bots
- Check webhook status
- Reinstall webhooks
- Delete webhooks
- View error logs

See `lib/actions/admin.ts` for admin functions.

## Backward Compatibility

Old paths are redirected via `next.config.ts`:
- `/api/telegram/inbox` → `/api/inbox-bot/webhook`
- `/api/inbox/*` → `/api/inbox-bot/crm/*`
- `/telegram/inbox` → `/inbox-bot/inbox`
- `/messages` → `/inbox-bot/inbox`
