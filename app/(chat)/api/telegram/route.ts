import { NextResponse } from 'next/server';
import { myProvider } from '@/lib/ai/providers';
import { generateText, convertToModelMessages } from 'ai';
import type { UIMessage } from '@/lib/types/messages';
import { formatTextForTelegram } from '../shared/message-utils';
import { getSessionFromBotRequest } from '../shared/auth';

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

    // Преобразуем UI-сообщение в формат модели и выполняем однократную генерацию текста
    const coreMessages = convertToModelMessages([message as UIMessage]);
    const { text } = await generateText({
      model,
      messages: coreMessages,
    });

    const formatted = formatTextForTelegram(text);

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
