export interface ToolCallInfo {
  name: string;
  args: Record<string, any>;
  result?: any;
  durationMs: number;
  error?: string;
  timestamp: number;
}

export interface StreamingMetrics {
  total: number;
  firstToken: number;
  chunks: number[];
}

export interface ReasoningStep {
  step: number;
  content: string;
  timestamp: number;
}

export interface MessageAnalyticsData {
  modelId: string;
  resolvedModelId: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    reasoningTokens?: number;
    cachedInputTokens?: number;
  };
  contextWindow: {
    maxOutputTokens: number;
    usedTokens: number;
    utilizationPercent: number;
  };
  timing: StreamingMetrics;
  toolCalls: ToolCallInfo[];
  reasoningSteps?: ReasoningStep[];
  finishReason: string;
  systemPrompt?: string;
  params?: {
    temperature?: number;
    maxOutputTokens?: number;
  };
  error?: string;
}

export interface MessageAnalytics {
  id: string;
  messageId: string;
  modelId: string;
  resolvedModelId: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  reasoningTokens?: number;
  cachedInputTokens?: number;
  contextWindowMaxTokens: number;
  contextWindowUsedTokens: number;
  contextWindowUtilizationPercent: number;
  durationMs: number;
  firstTokenMs: number;
  streamingLatency: number[];
  toolCalls: ToolCallInfo[];
  reasoningSteps?: ReasoningStep[];
  finishReason: string;
  systemPrompt?: string;
  temperature?: number;
  maxOutputTokens?: number;
  errorMessage?: string;
  createdAt: Date;
}
