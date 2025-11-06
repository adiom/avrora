import {
  customProvider,
  extractReasoningMiddleware,
  wrapLanguageModel,
} from 'ai';
import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { createOllama } from 'ollama-ai-provider-v2';
import { createPerplexity } from '@ai-sdk/perplexity';
import { createOpenAI } from '@ai-sdk/openai';
import { MODEL_REGISTRY, type LanguageModelKey } from './models';

// Re-export типов для обратной совместимости
export type { LanguageModelKey } from './models';

/**
 * Провайдеры моделей
 */
const perplexity = createPerplexity({
  apiKey: process.env.SONAR_API_KEY ?? '',
});

const openrouterApiKey = process.env.OPENROUTER_API_KEY;
let openrouter: ReturnType<typeof createOpenRouter> | null = null;
if (openrouterApiKey) {
  openrouter = createOpenRouter({ apiKey: openrouterApiKey });
} else {
  console.warn(
    '[providers] OPENROUTER_API_KEY отсутствует. Модели OpenRouter будут недоступны.',
  );
}

const ollama = createOllama({
  baseURL: 'http://192.168.199.11:11434/api',
});

const openai = createOpenAI({
  apiKey: process.env.MEGALLM_API_KEY,
  baseURL: 'https://ai.megallm.io/v1',
});

/**
 * Получить провайдер для модели на основе MODEL_REGISTRY
 */
function getProviderForModel(key: LanguageModelKey) {
  const config = MODEL_REGISTRY[key];

  switch (config.provider) {
    case 'openrouter':
      return openrouter;
    case 'perplexity':
      return perplexity;
    case 'ollama':
      return ollama;
    case 'openai':
      return openai;
    default:
      return null;
  }
}

/**
 * Создать language model для конкретного ключа
 */
function createLanguageModel(key: LanguageModelKey) {
  const config = MODEL_REGISTRY[key];
  const provider = getProviderForModel(key);

  if (!provider) {
    console.warn(`[providers] Provider for model "${key}" is not available`);
    return null;
  }

  let baseModel;

  // Для Perplexity используем функциональный вызов
  if (config.provider === 'perplexity') {
    baseModel = provider(config.providerId);
  }
  // Для Ollama используем прямой вызов
  else if (config.provider === 'ollama') {
    baseModel = provider(config.providerId);
  }
  // Для остальных используем .chat()
  else if ('chat' in provider) {
    baseModel = provider.chat(config.providerId);
  } else {
    return null;
  }

  // Если модель поддерживает reasoning - оборачиваем в middleware
  if (config.features.reasoning) {
    return wrapLanguageModel({
      model: baseModel,
      middleware: extractReasoningMiddleware({ tagName: 'think' }),
    });
  }

  return baseModel;
}

/**
 * Кастомный провайдер с автоматической генерацией моделей из MODEL_REGISTRY
 */
export const myProvider = customProvider({
  languageModels: Object.keys(MODEL_REGISTRY).reduce(
    (acc, key) => {
      const modelKey = key as LanguageModelKey;
      const model = createLanguageModel(modelKey);

      if (model) {
        acc[modelKey] = model;
      }

      return acc;
    },
    {} as Record<string, any>,
  ),
});

/**
 * Получить ID провайдера для модели (из MODEL_REGISTRY)
 */
export function getLanguageModelId(modelKey: LanguageModelKey): string {
  return MODEL_REGISTRY[modelKey].providerId;
}
