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
