import { tool } from 'ai';
import { z } from 'zod/v3';
import { getInboxMessagesByContact } from '@/lib/db/queries';

export const suggestInboxReplyTool = (_userId: string) =>
  tool({
    description:
      'Анализирует переписку с контактом в inbox и предлагает ответ. Используй этот инструмент, когда пользователь просит помочь ответить на сообщение.',
    inputSchema: z.object({
      contactId: z.string().describe('ID контакта из inbox'),
      tone: z
        .enum(['professional', 'friendly', 'brief'])
        .describe('Тон ответа: профессиональный, дружеский или краткий')
        .default('friendly'),
      context: z
        .string()
        .optional()
        .describe(
          'Дополнительный контекст для формирования ответа (если пользователь указал особые пожелания)',
        ),
    }),
    execute: async ({ contactId, tone, context }) => {
      try {
        // Загружаем историю сообщений
        const messages = await getInboxMessagesByContact(contactId);

        if (messages.length === 0) {
          return {
            success: false,
            error: 'Нет сообщений для анализа',
          };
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

        const prompt = `Ты помогаешь составить ответ на сообщение в Telegram.

История переписки:
${conversationHistory}

${toneInstructions[tone]}
${context ? `\nДополнительный контекст: ${context}` : ''}

Предложи естественный и уместный ответ на последнее сообщение клиента. Ответ должен быть на русском языке.`;

        return {
          success: true,
          suggestedReply: prompt,
          messageCount: recentMessages.length,
        };
      } catch (error) {
        console.error('Error in suggestInboxReply:', error);
        return {
          success: false,
          error: 'Ошибка при генерации ответа',
        };
      }
    },
  });
