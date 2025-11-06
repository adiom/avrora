import type { UserType } from '@/app/(auth)/auth';

/**
 * Типы ключей моделей - синхронизированы с providers.ts
 */
export type LanguageModelKey =
  | 'chat-model'
  | 'chat-model-reasoning'
  | 'title-model'
  | 'artifact-model'
  | 'small-model'
  | 'lmstudio-model'
  | 'sonar-pro'
  | 'openai-gpt-5';

/**
 * Типы ключей для embedding моделей
 */
export type EmbeddingModelKey = 'embedding-model' | 'openai-embedding';

/**
 * Категории моделей для группировки в UI
 */
export type ModelCategory =
  | 'chat'
  | 'reasoning'
  | 'utility'
  | 'local'
  | 'search'
  | 'embedding';

/**
 * Провайдеры моделей
 */
export type ModelProvider = 'openrouter' | 'openai' | 'perplexity' | 'ollama';

/**
 * Полная конфигурация модели - единый источник истины
 */
export interface ModelConfig {
  // Backend configuration
  key: LanguageModelKey;
  providerId: string;
  provider: ModelProvider;

  // UI metadata
  name: string;
  description: string;
  category: ModelCategory;
  isVisibleInSelector: boolean;

  // Features
  features: {
    streaming: boolean;
    tools: boolean;
    vision: boolean;
    reasoning: boolean;
  };

  // Limits
  limits: {
    maxTokens: number;
    contextWindow: number;
  };

  // Access control (если не указано - доступна всем)
  requiredUserTypes?: UserType[];
}

/**
 * Конфигурация embedding модели
 */
export interface EmbeddingModelConfig {
  // Backend configuration
  key: EmbeddingModelKey;
  providerId: string;
  provider: ModelProvider | 'custom';
  apiUrl: string;

  // UI metadata
  name: string;
  description: string;

  // Embedding-specific
  dimensions: number;
  maxInputTokens: number;

  // Access control
  requiredUserTypes?: UserType[];
}

/**
 * MODEL_REGISTRY - единственный источник истины для всех моделей
 * Все остальные массивы и конфигурации генерируются из этого реестра
 */
export const MODEL_REGISTRY: Record<LanguageModelKey, ModelConfig> = {
  'chat-model': {
    key: 'chat-model',
    providerId: 'openai/gpt-oss-20b:free',
    provider: 'openrouter',
    name: 'Avrora',
    description: 'Основная разговорная модель с быстрыми ответами',
    category: 'chat',
    isVisibleInSelector: true,
    features: {
      streaming: true,
      tools: true,
      vision: false,
      reasoning: false,
    },
    limits: {
      maxTokens: 4096,
      contextWindow: 128000,
    },
  },

  'chat-model-reasoning': {
    key: 'chat-model-reasoning',
    providerId: 'openai/o4-mini-high',
    provider: 'openrouter',
    name: 'Avrora Reasoning',
    description: 'Модель с глубоким мышлением для сложных задач',
    category: 'reasoning',
    isVisibleInSelector: true,
    features: {
      streaming: true,
      tools: true,
      vision: false,
      reasoning: true,
    },
    limits: {
      maxTokens: 8192,
      contextWindow: 128000,
    },
  },

  'openai-gpt-5': {
    key: 'openai-gpt-5',
    providerId: 'gpt-5-mini',
    provider: 'openai',
    name: 'Mega5',
    description: 'Самая мощная модель для сложных задач',
    category: 'chat',
    isVisibleInSelector: true,
    features: {
      streaming: true,
      tools: true,
      vision: true,
      reasoning: true,
    },
    limits: {
      maxTokens: 300,
      contextWindow: 200000,
    },
  },

  'lmstudio-model': {
    key: 'lmstudio-model',
    providerId: 'granite4:micro-h',
    provider: 'ollama',
    name: 'Ингрия',
    description: 'Локальная модель для быстрых ответов',
    category: 'local',
    isVisibleInSelector: true,
    features: {
      streaming: true,
      tools: false,
      vision: false,
      reasoning: false,
    },
    limits: {
      maxTokens: 2048,
      contextWindow: 8192,
    },
  },

  'sonar-pro': {
    key: 'sonar-pro',
    providerId: 'sonar-pro',
    provider: 'perplexity',
    name: 'Sonar Pro',
    description: 'Поиск в реальном времени с цитированием источников',
    category: 'search',
    isVisibleInSelector: true,
    features: {
      streaming: true,
      tools: false,
      vision: false,
      reasoning: false,
    },
    limits: {
      maxTokens: 4096,
      contextWindow: 128000,
    },
  },

  'title-model': {
    key: 'title-model',
    providerId: 'openai-gpt-oss-20b',
    provider: 'openai',
    name: 'Title Generator',
    description: 'Служебная модель для генерации заголовков',
    category: 'utility',
    isVisibleInSelector: false,
    features: {
      streaming: false,
      tools: false,
      vision: false,
      reasoning: false,
    },
    limits: {
      maxTokens: 100,
      contextWindow: 8192,
    },
  },

  'artifact-model': {
    key: 'artifact-model',
    providerId: 'gpt-5',
    provider: 'openai',
    name: 'Artifact Generator',
    description: 'Служебная модель для генерации артефактов',
    category: 'utility',
    isVisibleInSelector: false,
    features: {
      streaming: true,
      tools: false,
      vision: false,
      reasoning: false,
    },
    limits: {
      maxTokens: 8192,
      contextWindow: 128000,
    },
  },

  'small-model': {
    key: 'small-model',
    providerId: 'google/gemini-2.5-flash-image-preview',
    provider: 'openrouter',
    name: 'Vision Model',
    description: 'Служебная модель для обработки изображений',
    category: 'utility',
    isVisibleInSelector: false,
    features: {
      streaming: true,
      tools: true,
      vision: true,
      reasoning: false,
    },
    limits: {
      maxTokens: 8192,
      contextWindow: 32768,
    },
  },
} as const;

/**
 * EMBEDDING_REGISTRY - реестр моделей для embeddings
 * Управляет конфигурацией всех embedding моделей
 */
export const EMBEDDING_REGISTRY: Record<
  EmbeddingModelKey,
  EmbeddingModelConfig
> = {
  'embedding-model': {
    key: 'embedding-model',
    providerId: 'nomic-ai/nomic-embed-text-v1.5',
    provider: 'custom',
    apiUrl: process.env.EMBEDDING_API_URL || 'http://127.0.0.1:1234/v1',
    name: 'Nomic Embed Text v1.5',
    description:
      'Локальная embedding модель для семантического поиска (768 dimensions)',
    dimensions: 768,
    maxInputTokens: 8192,
  },
  'openai-embedding': {
    key: 'openai-embedding',
    providerId: 'text-embedding-3-small',
    provider: 'openai',
    apiUrl: 'https://api.openai.com/v1',
    name: 'OpenAI Text Embedding 3 Small',
    description: 'OpenAI embedding модель (1536 dimensions)',
    dimensions: 1536,
    maxInputTokens: 8191,
  },
} as const;

/**
 * Дефолтная embedding модель
 */
export const DEFAULT_EMBEDDING_MODEL: EmbeddingModelKey = 'embedding-model';

/**
 * Дефолтная модель для новых чатов
 */
export const DEFAULT_CHAT_MODEL: LanguageModelKey = 'openai-gpt-5';

/**
 * Legacy interface для обратной совместимости
 */
export interface ChatModel {
  id: LanguageModelKey;
  name: string;
  description: string;
}

/**
 * Модели, доступные в UI селекторе
 * Генерируется автоматически из MODEL_REGISTRY
 */
export const chatModels: ChatModel[] = Object.values(MODEL_REGISTRY)
  .filter((model) => model.isVisibleInSelector)
  .map((model) => ({
    id: model.key,
    name: model.name,
    description: model.description,
  }));

/**
 * Валидные ключи моделей для zod схем
 */
export const VALID_MODEL_KEYS = Object.keys(MODEL_REGISTRY) as [
  LanguageModelKey,
  ...LanguageModelKey[],
];

/**
 * Валидные ключи моделей, видимых в селекторе
 */
export const VALID_CHAT_MODEL_KEYS = chatModels.map((m) => m.id) as [
  LanguageModelKey,
  ...LanguageModelKey[],
];
