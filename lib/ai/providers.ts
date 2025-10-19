import {
  customProvider,
  extractReasoningMiddleware,
  wrapLanguageModel,
} from 'ai';
import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { isTestEnvironment } from '../constants';

// Публичные типы
export type LanguageModelKey =
  | 'chat-model'
  | 'chat-model-reasoning'
  | 'title-model'
  | 'artifact-model'
  | 'small-model';

// Конфигурация продакшн моделей - единственный источник истины
const PROD_MODELS = {
  'chat-model': 'deepseek/deepseek-r1',
  'chat-model-reasoning': 'openai/o4-mini-high',
  'title-model': 'openai/gpt-5-nano',
  'artifact-model': 'openai/gpt-5-mini',
  'small-model': 'google/gemini-2.5-flash-image-preview',
} as const satisfies Record<LanguageModelKey, string>;

// Провайдер OpenRouter (AI SDK v5)
const openrouterApiKey = process.env.OPENROUTER_API_KEY;
if (!openrouterApiKey) {
  throw new Error('OPENROUTER_API_KEY не задан в переменных окружения');
}
const openrouter = createOpenRouter({
  apiKey: openrouterApiKey,
});

// В продакшне не подтягиваем тестовые зависимости. Для тестов используем динамический импорт.
export const myProvider = customProvider({
  languageModels: {
    'chat-model': openrouter.chat(PROD_MODELS['chat-model']),
    'chat-model-reasoning': wrapLanguageModel({
      model: openrouter.chat(PROD_MODELS['chat-model-reasoning']),
      middleware: extractReasoningMiddleware({ tagName: 'think' }),
    }),
    'title-model': openrouter.chat(PROD_MODELS['title-model']),
    'artifact-model': openrouter.chat(PROD_MODELS['artifact-model']),
    'small-model': openrouter.chat(PROD_MODELS['small-model']),
  },
});

const testModelLabels: Readonly<
  Record<Exclude<LanguageModelKey, 'small-model'>, string>
> = {
  'chat-model': 'test:chat-model',
  'chat-model-reasoning': 'test:chat-model-reasoning',
  'title-model': 'test:title-model',
  'artifact-model': 'test:artifact-model',
};

export function getLanguageModelId(modelKey: string): string {
  if (isTestEnvironment) {
    // В тестовой среде возвращаем читаемые ярлыки для отладки
    return (testModelLabels as Record<string, string>)[modelKey] ?? modelKey;
  }
  return (PROD_MODELS as Record<string, string>)[modelKey] ?? modelKey;
}
