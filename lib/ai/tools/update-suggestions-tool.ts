// Загружаем переменные окружения в самом начале
import { config } from 'dotenv';
config({ path: '.env.local' });

import { tool } from 'ai';
import { z } from 'zod/v3';
import { generateSuggestionsFromInterests } from './generate-suggestions-from-interests';
import { createSuggestionSet } from '@/lib/aurora-suggestions';

export const updateSuggestionsTool = tool({
  description: 'Обновить предложения Авроры на основе ее текущих интересов',
  inputSchema: z.object({
    reason: z.string().optional().describe('Причина обновления предложений'),
  }),
  execute: async ({ reason }) => {
    try {
      console.log('🤖 Аврора обновляет предложения...');
      if (reason) {
        console.log(`📝 Причина: ${reason}`);
      }

      // Генерируем предложения на основе интересов
      const suggestions = await generateSuggestionsFromInterests();

      if (suggestions.length === 0) {
        return {
          success: false,
          message: 'Не удалось сгенерировать предложения из интересов',
          suggestions: [],
        };
      }

      // Создаем новый набор предложений
      const newSuggestions = await createSuggestionSet(suggestions);

      console.log(`✅ Обновлено ${newSuggestions.length} предложений`);

      return {
        success: true,
        message: `Успешно обновлено ${newSuggestions.length} предложений на основе интересов Авроры`,
        suggestions: newSuggestions.map((s) => ({
          title: s.title,
          label: s.label,
          action: s.action,
        })),
        count: newSuggestions.length,
      };
    } catch (error) {
      console.error('Ошибка обновления предложений:', error);
      return {
        success: false,
        message: `Ошибка обновления предложений: ${error instanceof Error ? error.message : 'Неизвестная ошибка'}`,
        suggestions: [],
      };
    }
  },
});
