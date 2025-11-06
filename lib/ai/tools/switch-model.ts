import { tool } from 'ai';
import { z } from 'zod';
import { MODEL_REGISTRY, VALID_CHAT_MODEL_KEYS } from '@/lib/ai/models';
import type { LanguageModelKey } from '@/lib/ai/models';

/**
 * AI Tool для переключения модели во время разговора
 * Используется когда пользователь явно просит сменить модель
 *
 * Примеры команд:
 * - "используй модель sonar"
 * - "переключись на reasoning"
 * - "давай возьмем GPT-5"
 */
export const switchModelTool = tool({
  description: `Switch the AI model when user explicitly requests it. 
  Use this when user says phrases like 'используй модель X', 'switch to X', 'переключись на X'.
  Available models: ${VALID_CHAT_MODEL_KEYS.map((key) => `${key} (${MODEL_REGISTRY[key].name})`).join(', ')}`,

  inputSchema: z.object({
    modelId: z
      .enum(VALID_CHAT_MODEL_KEYS)
      .describe('The model key to switch to'),
    reason: z
      .string()
      .optional()
      .describe('Optional reason why switching (extracted from user message)'),
  }),

  execute: async ({ modelId, reason }) => {
    const model = MODEL_REGISTRY[modelId as LanguageModelKey];

    if (!model) {
      return {
        success: false,
        error: `Модель ${modelId} не найдена`,
      };
    }

    if (!model.isVisibleInSelector) {
      return {
        success: false,
        error: `Модель ${model.name} является служебной и не доступна для переключения`,
      };
    }

    // Возвращаем специальное событие для фронтенда
    return {
      success: true,
      type: 'MODEL_SWITCH',
      data: {
        modelId,
        modelName: model.name,
        modelDescription: model.description,
        reason: reason || 'User request',
      },
      message: 'Переключаюсь на модель ${model.name}. ${model.description}',
    }; // ← закрывает return объект
  }, // ← закрывает функцию execute
}); // ← закрывает вызов tool()

/**
 * Утилита для парсинга команд смены модели из текста (fallback)
 * Используется если AI не вызвал tool
 */
export function detectModelSwitchCommand(
  text: string,
): { modelId: LanguageModelKey; confidence: number } | null {
  const normalizedText = text.toLowerCase().trim();

  // Паттерны для русского и английского
  const patterns = [
    // Явные команды
    /(?:используй|включи|активируй|переключись на|switch to|use model)\s+(?:модель\s+)?(\w+[-\w]*)/i,
    // Неявные
    /(?:давай|попробуй|возьми(?:м)?)\s+(\w+[-\w]*)/i,
  ];

  for (const pattern of patterns) {
    const match = normalizedText.match(pattern);
    if (match) {
      const modelQuery = match[1].toLowerCase();

      // Ищем подходящую модель по имени или ключу
      for (const [key, model] of Object.entries(MODEL_REGISTRY)) {
        if (!model.isVisibleInSelector) {
          continue;
        }

        const modelKey = key.toLowerCase();
        const modelName = model.name.toLowerCase();

        // Точное совпадение с ключом
        if (modelKey === modelQuery || modelKey.includes(modelQuery)) {
          return {
            modelId: key as LanguageModelKey,
            confidence: 0.9,
          };
        }

        // Совпадение с именем
        if (modelName.includes(modelQuery) || modelQuery.includes(modelName)) {
          return {
            modelId: key as LanguageModelKey,
            confidence: 0.7,
          };
        }

        // Алиасы
        const aliases: Record<string, LanguageModelKey> = {
          sonar: 'sonar-pro',
          'sonar pro': 'sonar-pro',
          reasoning: 'chat-model-reasoning',
          'reasoning mode': 'chat-model-reasoning',
          avrora: 'chat-model',
          gpt5: 'openai-gpt-5',
          'gpt-5': 'openai-gpt-5',
          ingria: 'lmstudio-model',
          ингрия: 'lmstudio-model',
        };

        if (aliases[modelQuery] === key) {
          return {
            modelId: key as LanguageModelKey,
            confidence: 0.8,
          };
        }
      }
    }
  }

  return null;
}
