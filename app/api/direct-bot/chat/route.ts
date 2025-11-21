import { NextResponse } from 'next/server';
import { myProvider } from '@/lib/ai/providers';
import { streamText, convertToModelMessages } from 'ai';
import type { UIMessage } from '@/lib/types/messages';
import { formatTextForTelegram } from '@/app/(chat)/api/shared/message-utils';
import { getSessionFromBotRequest } from '@/app/(chat)/api/shared/auth';
import { saveMessages, getChatById, saveChat, getUserById } from '@/lib/db/queries';
import { convertV5MessageToV4 } from '@/lib/convert-messages';
import { generateUUID } from '@/lib/utils';
import { buildSystemPrompt } from '@/lib/ai/prompts';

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
  selectedChatModel: 'chat-model' | 'openai-gpt-5';
  selectedVisibilityType: 'private' | 'public';
}

export async function POST(request: Request) {
  try {
    // Авторизация бота и определение пользователя
    const session = await getSessionFromBotRequest(request);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Получить данные пользователя для system prompt
    const userData = await getUserById(session.user.id);

    const json = (await request.json()) as TelegramPostBody;

    const { id, message, selectedChatModel } = json;
    if (!(id && message)) {
      return NextResponse.json({ error: 'Bad Request' }, { status: 400 });
    }

    const model = myProvider.languageModel(selectedChatModel ?? 'chat-model');

    const normalizedMessage: UIMessage = (
      'parts' in message
        ? {
            ...message,
            parts: Array.isArray((message as any).parts)
              ? (message as any).parts
              : [],
          }
        : {
            id: (message as any).id,
            role: 'user',
            createdAt: new Date((message as any).createdAt || new Date()),
            parts: Array.isArray((message as any).parts)
              ? (message as any).parts
              : [],
          }
    ) as UIMessage;

    // Преобразуем UI-сообщение в формат модели с поддержкой файлов
    const coreMessages = convertToModelMessages([normalizedMessage]);

    // Строим system prompt для Telegram
    const systemPrompt = buildSystemPrompt({
      type: 'telegram',
      selectedChatModel: selectedChatModel ?? 'chat-model',
      userName: userData?.name || undefined,
      features: {
        memory: false, // Отключаем память для Telegram
        artifacts: false, // Отключаем артефакты для Telegram
        parseUrl: true, // Включаем парсинг URL для Telegram
      },
    });

    // Используем streamText с system prompt
    const result = streamText({
      model,
      system: systemPrompt,
      temperature: 0,
      messages: coreMessages,
    });

    // Собираем весь текст ответа
    let text = '';
    for await (const chunk of result.textStream) {
      text += chunk;
    }

    const formatted = formatTextForTelegram(text);

    // Проверяем существование чата и создаем если нужно
    const existingChat = await getChatById({ id });
    if (!existingChat) {
      await saveChat({
        id,
        userId: session.user.id,
        title: 'Telegram Chat',
        visibility: 'private',
      });
    }

    // Сохраняем сообщение пользователя в БД
    const userCreatedAt =
      normalizedMessage.createdAt instanceof Date
        ? normalizedMessage.createdAt
        : normalizedMessage.createdAt
          ? new Date(normalizedMessage.createdAt)
          : new Date();
    const normalizedAttachments = Array.isArray(normalizedMessage.attachments)
      ? normalizedMessage.attachments
      : [];

    const v5UserMessage = {
      id: normalizedMessage.id,
      role: 'user' as const,
      parts: normalizedMessage.parts,
      createdAt: userCreatedAt,
      attachments: normalizedAttachments,
    } as any;

    const v4UserMessage = convertV5MessageToV4(v5UserMessage);

    await saveMessages({
      messages: [
        {
          chatId: id,
          id: v4UserMessage.id,
          role: v4UserMessage.role,
          parts: v4UserMessage.parts,
          createdAt: new Date(),
          attachments: Array.isArray((v4UserMessage as any).attachments)
            ? (v4UserMessage as any).attachments
            : Array.isArray(normalizedAttachments)
              ? normalizedAttachments
              : [],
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

    await saveMessages({
      messages: [
        {
          chatId: id,
          id: v4BotMessage.id,
          role: v4BotMessage.role,
          parts: v4BotMessage.parts,
          createdAt: new Date(),
          attachments: Array.isArray((v4BotMessage as any).attachments)
            ? (v4BotMessage as any).attachments
            : Array.isArray(v5BotMessage.attachments)
              ? v5BotMessage.attachments
              : [],
        },
      ],
    });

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
