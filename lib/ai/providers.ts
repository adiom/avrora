import {
  customProvider,
  extractReasoningMiddleware,
  wrapLanguageModel,
} from 'ai';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import { isTestEnvironment } from '../constants';
import {
  artifactModel,
  chatModel,
  reasoningModel,
  titleModel,
} from './models.test';

// Публичные типы
export type LanguageModelKey =
  | 'chat-model'
  | 'chat-model-reasoning'
  | 'title-model'
  | 'artifact-model'
  | 'small-model';

// Конфигурация продакшн моделей - единственный источник истины
const PROD_MODELS = {
  'chat-model': 'openai/gpt-5-mini',
  'chat-model-reasoning': 'openai/o4-mini-high',
  'title-model': 'openai/gpt-oss-20b:free',
  'artifact-model': 'openai/gpt-5-mini',
  'small-model': 'google/gemini-2.5-flash-image-preview',
} as const satisfies Record<LanguageModelKey, string>;

// Чтобы ускорить ответ, можно уменьшить параметр stream chunk size или использовать более быстрые модели.
// В openrouter можно явно указать низкую температуру (temperature: 0), уменьшить max_tokens и использовать streaming (stream: true).
// Также можно попытаться проставить "X-Accel" и "Cache-Control", но не все опции поддерживаются openrouter напрямую.
// Пример настройки с явным stream:

const openrouter = createOpenAICompatible({
  name: 'openrouter',
  baseURL: 'https://openrouter.ai/api/v1',
  headers: {
    Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
    'X-Title': 'Aurora',
    'HTTP-Referer': 'https://canfly.org',
  },
});

export const myProvider = isTestEnvironment
  ? customProvider({
      languageModels: {
        'chat-model': chatModel,
        'chat-model-reasoning': reasoningModel,
        'title-model': titleModel,
        'artifact-model': artifactModel,
      },
    })
  : customProvider({
      languageModels: {
        'chat-model': openrouter(PROD_MODELS['chat-model']),
        'chat-model-reasoning': wrapLanguageModel({
          model: openrouter(PROD_MODELS['chat-model-reasoning']),
          middleware: extractReasoningMiddleware({ tagName: 'think' }),
        }),
        'title-model': openrouter(PROD_MODELS['title-model']),
        'artifact-model': openrouter(PROD_MODELS['artifact-model']),
        'small-model': openrouter(PROD_MODELS['small-model']),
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
