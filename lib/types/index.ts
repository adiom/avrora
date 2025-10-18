// Типы для UI и потоковых данных (AI SDK v5)
import type { UIMessage } from './messages';

export type ChatMessage = UIMessage;

export type Attachment = {
  readonly url: string;
  readonly name: string;
  readonly contentType: string;
};

export type AppUsage = {
  readonly inputTokens?: number;
  readonly outputTokens?: number;
  readonly totalTokens?: number;
};

// Кастомные типы событий, летящих через onData → DataStreamProvider
export type CustomUIDataTypes =
  | { type: 'data-appendMessage'; data: string }
  | {
      type: 'tool-progress';
      data: {
        tool: string;
        stage: 'start' | 'step' | 'finish';
        message?: string;
      };
    }
  | {
      type: 'url_analysis_status';
      data: {
        status: 'processing' | 'analyzing' | 'completed';
        message: string;
        url: string;
      };
    }
  | {
      type: 'url_content';
      data: {
        url: string;
        title: string;
        description: string;
        contentLength: number;
        wordCount: number;
        metadata: Record<string, any>;
      };
    }
  | {
      type: 'url_analysis';
      data: {
        id: string;
        url: string;
        analysisType: string;
        result: any;
        timestamp: string;
      };
    }
  | { type: 'url_analysis_error'; data: { error: string; url: string } }
  | { type: 'data-usage'; data: AppUsage };

export type { UIMessage };
