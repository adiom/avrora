import type { UIMessage as BaseUIMessage } from 'ai';

// Кастомный тип UIMessage с поддержкой всех наших специфических полей
export interface UIMessage extends BaseUIMessage {
  // Метаданные сообщения
  id: string;
  createdAt: Date;

  // Вложения (заменяют experimental_attachments)
  attachments?: Array<{
    url: string;
    name: string;
    contentType: string;
  }>;

  // Дополнительные поля для аналитики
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

// Типы для частей сообщений
export interface TextPart {
  type: 'text';
  text: string;
}

export interface ReasoningPart {
  type: 'reasoning';
  reasoningText: string;
}

export interface ToolInvocationPart {
  type: `tool-${string}`;
  toolCallId: string;
  state:
    | 'input-streaming'
    | 'input-available'
    | 'output-available'
    | 'output-error';
  input?: any;
  output?: any;
}

export interface DataPart {
  type: 'data';
  url: string;
  mediaType: string;
}

export interface SourcePart {
  type: 'source';
  source: string;
  mimeType: string;
}

export type MessagePart =
  | TextPart
  | ReasoningPart
  | ToolInvocationPart
  | DataPart
  | SourcePart;
