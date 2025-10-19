'use client';

import { useState } from 'react';
import { useMessageAnalytics } from '@/hooks/use-message-analytics';
import {
  ChevronDown,
  ChevronUp,
  Bot,
  Clock,
  Hash,
  Wrench,
  Brain,
  Settings,
  AlertCircle,
} from 'lucide-react';
import {
  Context,
  ContextTrigger,
  ContextContent,
  ContextContentHeader,
  ContextContentBody,
  ContextContentFooter,
  ContextInputUsage,
  ContextOutputUsage,
  ContextReasoningUsage,
  ContextCacheUsage,
} from '@/components/ai-elements/context';

interface MessageAnalyticsProps {
  messageId: string;
}

export function MessageAnalytics({ messageId }: MessageAnalyticsProps) {
  const { analytics, isLoading, error } = useMessageAnalytics(messageId);
  const [isExpanded, setIsExpanded] = useState(false);

  if (isLoading) {
    return (
      <div className="mt-2 text-sm text-muted-foreground">
        Загрузка аналитики...
      </div>
    );
  }

  if (error || !analytics) {
    return (
      <div className="mt-2 text-sm text-muted-foreground">
        Аналитика недоступна
      </div>
    );
  }

  const formatDuration = (ms: number) => {
    if (ms < 1000) return `${ms}мс`;
    return `${(ms / 1000).toFixed(1)}с`;
  };

  const formatTokens = (tokens: number) => {
    if (tokens < 1000) return tokens.toString();
    return `${(tokens / 1000).toFixed(1)}k`;
  };

  const getModelDisplayName = (modelId: string) => {
    const modelMap: Record<string, string> = {
      'chat-model': 'GPT-4o',
      'chat-model-reasoning': 'o1-preview',
      'chat-model-fast': 'GPT-4o-mini',
    };
    return modelMap[modelId] || modelId;
  };

  const getFinishReasonColor = (reason: string) => {
    switch (reason) {
      case 'stop':
        return 'text-green-600';
      case 'length':
        return 'text-yellow-600';
      case 'tool-calls':
        return 'text-blue-600';
      case 'error':
        return 'text-red-600';
      default:
        return 'text-gray-600';
    }
  };

  return (
    <div className="mt-2 border-t border-border/50 pt-2">
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex w-full items-center justify-between text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <span className="flex items-center gap-2">
          <Bot className="h-3 w-3" />
          Аналитика сообщения
        </span>
        {isExpanded ? (
          <ChevronUp className="h-3 w-3" />
        ) : (
          <ChevronDown className="h-3 w-3" />
        )}
      </button>
      {isExpanded && (
        <div className="mt-3 space-y-3 text-sm">
          {/* Модель и время */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="flex items-center gap-2 p-2 bg-muted/30 rounded-md">
              <Bot className="h-4 w-4 text-blue-600" />
              <div>
                <div className="font-medium">
                  {getModelDisplayName(analytics.modelId)}
                </div>
                <div className="text-xs text-muted-foreground">
                  {analytics.resolvedModelId}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 p-2 bg-muted/30 rounded-md">
              <Clock className="h-4 w-4 text-green-600" />
              <div>
                <div className="font-medium">
                  {formatDuration(analytics.durationMs)}
                </div>
                <div className="text-xs text-muted-foreground">
                  First token: {formatDuration(analytics.firstTokenMs)}
                </div>
              </div>
            </div>
          </div>

          {/* Контекстное окно */}
          <div className="p-2 bg-muted/30 rounded-md">
            <div className="flex items-center gap-2 mb-2">
              <Hash className="h-4 w-4 text-purple-600" />
              <span className="font-medium">Контекстное окно</span>
            </div>
            <Context
              maxTokens={analytics.contextWindowMaxTokens || 128000}
              usedTokens={
                analytics.contextWindowUsedTokens || analytics.totalTokens
              }
              usage={{
                inputTokens: analytics.inputTokens,
                outputTokens: analytics.outputTokens,
                totalTokens: analytics.totalTokens,
                reasoningTokens: analytics.reasoningTokens || undefined,
                cachedInputTokens: analytics.cachedInputTokens || undefined,
              }}
              modelId={analytics.resolvedModelId}
            >
              <ContextTrigger />
              <ContextContent>
                <ContextContentHeader />
                <ContextContentBody>
                  <>
                    <ContextInputUsage />
                    <ContextOutputUsage />
                    {analytics.reasoningTokens &&
                      analytics.reasoningTokens > 0 && (
                        <ContextReasoningUsage />
                      )}
                    {analytics.cachedInputTokens &&
                      analytics.cachedInputTokens > 0 && <ContextCacheUsage />}
                  </>
                </ContextContentBody>
                <ContextContentFooter />
              </ContextContent>
            </Context>
          </div>

          {/* Tool calls */}
          {analytics.toolCalls && analytics.toolCalls.length > 0 && (
            <div className="p-2 bg-muted/30 rounded-md">
              <div className="flex items-center gap-2 mb-2">
                <Wrench className="h-4 w-4 text-orange-600" />
                <span className="font-medium">
                  Инструменты ({analytics.toolCalls.length})
                </span>
              </div>
              <div className="space-y-1">
                {analytics.toolCalls.map((tool, index) => (
                  <div
                    key={`${tool.name}-${tool.timestamp}-${index}`}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="font-mono">{tool.name}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground">
                        {formatDuration(tool.durationMs)}
                      </span>
                      {tool.error ? (
                        <AlertCircle className="h-3 w-3 text-red-500" />
                      ) : (
                        <div className="h-2 w-2 rounded-full bg-green-500" />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Reasoning steps */}
          {analytics.reasoningSteps && analytics.reasoningSteps.length > 0 && (
            <div className="p-2 bg-muted/30 rounded-md">
              <div className="flex items-center gap-2 mb-2">
                <Brain className="h-4 w-4 text-indigo-600" />
                <span className="font-medium">
                  Рассуждения ({analytics.reasoningSteps.length})
                </span>
              </div>
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {analytics.reasoningSteps.map((step, index) => (
                  <div
                    key={`reasoning-${step.step}-${step.timestamp}`}
                    className="text-xs"
                  >
                    <div className="font-medium">Шаг {step.step}</div>
                    <div className="text-muted-foreground truncate">
                      {step.content}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Параметры и статус */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-2 bg-muted/30 rounded-md">
              <div className="flex items-center gap-2 mb-1">
                <Settings className="h-4 w-4 text-gray-600" />
                <span className="font-medium">Параметры</span>
              </div>
              <div className="text-xs space-y-1">
                {analytics.temperature && (
                  <div>
                    Temperature: {(analytics.temperature / 100).toFixed(2)}
                  </div>
                )}
                {analytics.maxOutputTokens && (
                  <div>Max tokens: {analytics.maxOutputTokens}</div>
                )}
              </div>
            </div>

            <div className="p-2 bg-muted/30 rounded-md">
              <div className="flex items-center gap-2 mb-1">
                <div
                  className={`h-2 w-2 rounded-full ${
                    analytics.finishReason === 'stop'
                      ? 'bg-green-500'
                      : analytics.finishReason === 'length'
                        ? 'bg-yellow-500'
                        : analytics.finishReason === 'tool-calls'
                          ? 'bg-blue-500'
                          : 'bg-red-500'
                  }`}
                />
                <span className="font-medium">Статус</span>
              </div>
              <div
                className={`text-xs ${getFinishReasonColor(analytics.finishReason)}`}
              >
                {analytics.finishReason}
              </div>
            </div>
          </div>

          {/* Ошибки */}
          {analytics.errorMessage && (
            <div className="p-2 bg-red-50 border border-red-200 rounded-md">
              <div className="flex items-center gap-2 text-red-800">
                <AlertCircle className="h-4 w-4" />
                <span className="font-medium">Ошибка</span>
              </div>
              <div className="text-xs text-red-700 mt-1">
                {analytics.errorMessage}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
