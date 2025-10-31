import {
  customProvider,
  extractReasoningMiddleware,
  wrapLanguageModel,
} from 'ai';
import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { createOllama } from 'ollama-ai-provider-v2';
import { createPerplexity } from '@ai-sdk/perplexity';
import { createOpenAI } from '@ai-sdk/openai';


// Публичные типы
export type LanguageModelKey =
  | 'chat-model'
  | 'chat-model-reasoning'
  | 'title-model'
  | 'artifact-model'
  | 'small-model'
  | 'lmstudio-model'
  | 'sonar-pro'
  | 'openai-gpt-5';

// Конфигурация продакшн моделей - единственный источник истины
const PROD_MODELS = {
  'chat-model': 'openai/gpt-oss-20b:free',
  'chat-model-reasoning': 'openai/o4-mini-high',
  'title-model': 'openai/gpt-5-nano',
  'artifact-model': 'openai/gpt-oss-20b:free',
  'small-model': 'google/gemini-2.5-flash-image-preview',
  'lmstudio-model': 'granite4:micro-h',
  'sonar-pro': 'sonar-pro',
  'openai-gpt-5': 'gpt-5'

} as const satisfies Record<LanguageModelKey, string>;

const perplexity = createPerplexity({
  apiKey: process.env.SONAR_API_KEY ?? '',
});

// Провайдер OpenRouter (AI SDK v5)
const openrouterApiKey = process.env.OPENROUTER_API_KEY;
if (!openrouterApiKey) {
  throw new Error('OPENROUTER_API_KEY не задан в переменных окружения');
}
const openrouter = createOpenRouter({
  apiKey: openrouterApiKey,
});

// Ollama провайдер (официальный)
const ollama = createOllama({
  baseURL: 'http://192.168.199.11:11434/api',
});

const openai = createOpenAI({
  apiKey: process.env.MEGALLM_API_KEY,
  baseURL: 'https://ai.megallm.io/v1',
});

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
    'sonar-pro': perplexity(PROD_MODELS['sonar-pro']),
    'lmstudio-model': ollama(PROD_MODELS['lmstudio-model']),
    // гдето тут нужно поменять внизу и подумать - если ли смысл делать свой роутер или зачем
    // так много моделей 
    'openai-gpt-5': openai.chat(PROD_MODELS['openai-gpt-5']),
  },
});

// Функция для получения ID модели по ключу
export function getLanguageModelId(modelKey: LanguageModelKey): string {
  return PROD_MODELS[modelKey];
}
