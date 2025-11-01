import type { NextRequest } from 'next/server';
import { auth } from '@/app/(auth)/auth';
import { getInboxMessagesByContact } from '@/lib/db/queries';
import { myProvider } from '@/lib/ai/providers';
import { streamText } from 'ai';

interface SuggestReplyBody {
  contactId: string;
  tone?: 'professional' | 'friendly' | 'brief';
  context?: string;
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user) {
      return new Response('Unauthorized', { status: 401 });
    }

    const body: SuggestReplyBody = await request.json();
    const { contactId, tone = 'friendly', context } = body;

    if (!contactId) {
      return new Response('contactId is required', { status: 400 });
    }

    // Загружаем историю сообщений
    const messages = await getInboxMessagesByContact(contactId);

    if (messages.length === 0) {
      return Response.json({
        success: false,
        error: 'Нет сообщений для анализа',
      });
    }

    // Берём последние 10 сообщений
    const recentMessages = messages.slice(-10);

    // Формируем контекст для LLM
    const conversationHistory = recentMessages
      .map(
        (msg) =>
          `[${msg.direction === 'incoming' ? 'Клиент' : 'Вы'}]: ${msg.text}`,
      )
      .join('\n');

    const toneInstructions = {
      professional: 'Используй профессиональный и деловой тон.',
      friendly: 'Используй дружелюбный и тёплый тон.',
      brief: 'Будь максимально кратким и по делу.',
    };

    const systemPrompt = `Ты помощник, который помогает составлять ответы на сообщения в Telegram.
${toneInstructions[tone]}
${context ? `\nДополнительный контекст: ${context}` : ''}

Твоя задача — предложить естественный и уместный ответ на последнее сообщение клиента.
Ответ должен быть на русском языке, если клиент писал на русском.
Не добавляй лишних объяснений, только сам ответ.`;

    const userPrompt = `История переписки:
${conversationHistory}

Предложи ответ на последнее сообщение клиента.`;

    const model = myProvider.languageModel('chat-model');

    const result = streamText({
      model,
      temperature: 0,
      system: systemPrompt,
      prompt: userPrompt,
    });

    // Собираем полный текст из стрима
    let fullText = '';
    for await (const chunk of result.textStream) {
      fullText += chunk;
    }

    return Response.json({ suggestion: fullText });
  } catch (error) {
    console.error('Error suggesting inbox reply:', error);
    return new Response('Internal Server Error', { status: 500 });
  }
}
