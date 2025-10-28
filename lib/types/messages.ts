import type { UIMessage as BaseUIMessage, UITools } from 'ai';

// Кастомный тип UIMessage с поддержкой дополнительных полей
export interface UIMessage
  extends BaseUIMessage<
    Record<string, unknown>,
    Record<string, unknown>,
    UITools
  > {
  id: string;
  createdAt?: Date;
  attachments?: Array<{
    url: string;
    name: string;
    contentType: string;
  }>;
  analytics?: {
    modelId: string;
    resolvedModelId: string;
    usage: {
      inputTokens: number;
      outputTokens: number;
      totalTokens: number;
    };
    timing: {
      total: number;
      firstToken: number;
      lastToken: number;
    };
    params?: {
      temperature?: number;
      maxOutputTokens?: number;
    };
  };
}

// Типы для MessageBlock компонента
export interface MessageAuthor {
  name: string;
  avatar?: string;
  role: 'user' | 'assistant' | 'system';
}

export interface MessageContent {
  text?: string;
  parts?: any[];
  attachments?: any[];
  toolCalls?: any[];
}

export interface MessageMeta {
  timestamp: Date | string;
  chatId?: string;
  analytics?: {
    usage?: {
      totalTokens?: number;
      inputTokens?: number;
      outputTokens?: number;
    };
    timing?: {
      total?: number;
    };
    modelId?: string;
  };
  customDomain?: string;
  rooms?: Array<{
    id: string;
    name: string;
    addedAt: Date;
  }>;
}
