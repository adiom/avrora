import { NextResponse } from 'next/server';
import { myProvider } from '@/lib/ai/providers';
import { streamText, convertToModelMessages } from 'ai';
import type { UIMessage } from '@/lib/types/messages';
import { formatTextForTelegram } from '../shared/message-utils';
import { getSessionFromBotRequest } from '../shared/auth';
import { saveMessages } from '@/lib/db/queries';
import { convertV5MessageToV4 } from '@/lib/convert-messages';
import { generateUUID } from '@/lib/utils';

export const maxDuration = 60;

interface TelegramPostBody {
  id: string;
  message:
    | UIMessage
    | {
        id: string;
        createdAt: string | Date;
        role: 'user';
        parts: Array<{ type: 'text'; text: string }>;
      };
  selectedChatModel: 'chat-model' | 'chat-model-reasoning';
  selectedVisibilityType: 'private' | 'public';
}

export async function POST(request: Request) {
  try {
    // Авторизация бота и определение пользователя
    const session = await getSessionFromBotRequest(request);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const json = (await request.json()) as TelegramPostBody;

    const { id, message, selectedChatModel } = json;
    if (!id || !message) {
      return NextResponse.json({ error: 'Bad Request' }, { status: 400 });
    }

    const model = myProvider.languageModel(selectedChatModel ?? 'chat-model');

    // Преобразуем UI-сообщение в формат модели с поддержкой файлов
    const coreMessages = convertToModelMessages([message as UIMessage]);

    // Используем streamText для поддержки файлов
    const result = streamText({
      model,
      messages: coreMessages,
    });

    // Собираем весь текст ответа
    let text = '';
    for await (const chunk of result.textStream) {
      text += chunk;
    }

    const formatted = formatTextForTelegram(text);

    // Сохраняем сообщение пользователя в БД
    const v5UserMessage = {
      id: message.id,
      role: 'user' as const,
      parts: message.parts,
      createdAt: new Date(message.createdAt || new Date()),
    } as any;

    const v4UserMessage = convertV5MessageToV4(v5UserMessage);

    /* FIXME(@ai-sdk-upgrade-v5): The `experimental_attachments` property has been replaced with the parts array. Please manually migrate following https://ai-sdk.dev/docs/migration-guides/migration-guide-5-0#attachments--file-parts */
    await saveMessages({
      messages: [
        {
          chatId: id,
          id: v4UserMessage.id,
          role: v4UserMessage.role,
          parts: v4UserMessage.parts,
          attachments: v4UserMessage.experimental_attachments ?? [],
          createdAt: new Date(),
        },
      ],
    });

    // Сохраняем ответ бота в БД
    const v5BotMessage = {
      id: generateUUID(),
      role: 'assistant' as const,
      parts: [{ type: 'text' as const, text: formatted }],
      createdAt: new Date(),
    } as any;

    const v4BotMessage = convertV5MessageToV4(v5BotMessage);

    /* FIXME(@ai-sdk-upgrade-v5): The `experimental_attachments` property has been replaced with the parts array. Please manually migrate following https://ai-sdk.dev/docs/migration-guides/migration-guide-5-0#attachments--file-parts */
    await saveMessages({
      messages: [
        {
          chatId: id,
          id: v4BotMessage.id,
          role: v4BotMessage.role,
          parts: v4BotMessage.parts,
          attachments: v4BotMessage.experimental_attachments ?? [],
          createdAt: new Date(),
        },
      ],
    });

    console.log(`💾 Telegram messages saved to chat ${id}`);

    // Единый JSON-ответ совместимый с текущим клиентом
    return NextResponse.json({
      choices: [{ message: { content: formatted } }],
    });
  } catch (error: any) {
    console.error('❌ Telegram API error:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 },
    );
  }
}
