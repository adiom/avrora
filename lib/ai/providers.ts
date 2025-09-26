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

const openrouter = createOpenAICompatible({
  name: 'openrouter',
  baseURL: 'https://openrouter.ai/api/v1',
  headers: {
    Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
    'X-Title': 'Aurora',
    'HTTP-Referer': 'https://avrora.click',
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
        'chat-model': openrouter('openai/gpt-4.1-nano'),
        'chat-model-reasoning': wrapLanguageModel({
          model: openrouter('openai/o4-mini-high'),
          middleware: extractReasoningMiddleware({ tagName: 'think' }),
        }),
        'title-model': openrouter('google/gemini-2.0-flash-lite-001'),
        'artifact-model': openrouter('openai/gpt-5'),
        'small-model': openrouter('google/gemini-2.5-flash-image-preview'),
      },
    });

// Публичная утилита для получения фактического идентификатора модели по ключу
export type LanguageModelKey =
  | 'chat-model'
  | 'chat-model-reasoning'
  | 'title-model'
  | 'artifact-model'
  | 'small-model';

const testModelLabels: Readonly<
  Record<Exclude<LanguageModelKey, 'small-model'>, string>
> = {
  'chat-model': 'test:chat-model',
  'chat-model-reasoning': 'test:chat-model-reasoning',
  'title-model': 'test:title-model',
  'artifact-model': 'test:artifact-model',
};

const prodModelLabels: Readonly<Record<LanguageModelKey, string>> = {
  'chat-model': 'openai/gpt-4.1-nano',
  'chat-model-reasoning': 'openai/o4-mini-high',
  'title-model': 'google/gemini-2.0-flash-lite-001',
  'artifact-model': 'openai/gpt-5',
  'small-model': 'google/gemini-2.5-flash-image-preview',
};

export function getLanguageModelId(modelKey: string): string {
  if (isTestEnvironment) {
    // В тестовой среде возвращаем читаемые ярлыки для отладки
    return (testModelLabels as Record<string, string>)[modelKey] ?? modelKey;
  }
  return (prodModelLabels as Record<string, string>)[modelKey] ?? modelKey;
}
