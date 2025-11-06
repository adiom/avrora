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

  if (error) {
    return (
      <div className="mt-2 text-sm text-red-500">
        Ошибка загрузки аналитики: {error.message}
      </div>
    );
  }

  if (!analytics) {
    return (
      <div className="mt-2 text-sm text-muted-foreground">
        Аналитика недоступна для сообщения {messageId}
      </div>
    );
  }

  const formatDuration = (ms: number) => {
    if (ms < 1000) {
      return `${ms}мс`;
    }
    return `${(ms / 1000).toFixed(1)}с`;
  };

  const formatTokens = (tokens: number) => {
    if (tokens < 1000) {
      return tokens.toString();
    }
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
          {/* Отладочная информация */}
          {process.env.NODE_ENV === 'development' && (
            <div className="p-2 bg-yellow-50 border border-yellow-200 rounded-md text-xs">
              <div className="font-medium text-yellow-800 mb-1">Отладка:</div>
              <div>Message ID: {messageId}</div>
              <div>Analytics ID: {analytics.id}</div>
              <div>
                Model: {analytics.modelId} → {analytics.resolvedModelId}
              </div>
              <div>
                Tokens: {analytics.inputTokens} + {analytics.outputTokens} ={' '}
                {analytics.totalTokens}
              </div>
              <div>Duration: {analytics.durationMs}ms</div>
              <div className="mt-2 text-xs text-gray-600">
                <div>Raw data: {JSON.stringify(analytics, null, 2)}</div>
              </div>
            </div>
          )}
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

          {/* Токены и стоимость */}
          <div className="p-2 bg-muted/30 rounded-md">
            <div className="flex items-center gap-2 mb-3">
              <Hash className="h-4 w-4 text-purple-600" />
              <span className="font-medium">Токены и стоимость</span>
            </div>

            {/* Общая информация о токенах */}
            <div className="grid grid-cols-2 gap-3 mb-3">
              <div className="text-center p-2 bg-background rounded-md">
                <div className="text-lg font-bold text-blue-600">
                  {formatTokens(analytics.inputTokens)}
                </div>
                <div className="text-xs text-muted-foreground">Входные</div>
              </div>
              <div className="text-center p-2 bg-background rounded-md">
                <div className="text-lg font-bold text-green-600">
                  {formatTokens(analytics.outputTokens)}
                </div>
                <div className="text-xs text-muted-foreground">Выходные</div>
              </div>
            </div>

            {/* Детальная разбивка */}
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Всего токенов:</span>
                <span className="font-mono">
                  {formatTokens(analytics.totalTokens)}
                </span>
              </div>

              {analytics.reasoningTokens && analytics.reasoningTokens > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Рассуждения:</span>
                  <span className="font-mono">
                    {formatTokens(analytics.reasoningTokens)}
                  </span>
                </div>
              )}

              {analytics.cachedInputTokens &&
                analytics.cachedInputTokens > 0 && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Кэш:</span>
                    <span className="font-mono">
                      {formatTokens(analytics.cachedInputTokens)}
                    </span>
                  </div>
                )}

              {/* Контекстное окно */}
              {analytics.contextWindowMaxTokens && (
                <div className="pt-2 border-t border-border/50">
                  <div className="flex justify-between mb-1">
                    <span className="text-muted-foreground">Контекст:</span>
                    <span className="font-mono">
                      {formatTokens(
                        analytics.contextWindowUsedTokens ||
                          analytics.totalTokens,
                      )}{' '}
                      / {formatTokens(analytics.contextWindowMaxTokens)}
                    </span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-2">
                    <div
                      className="bg-purple-600 h-2 rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, ((analytics.contextWindowUsedTokens || analytics.totalTokens) / analytics.contextWindowMaxTokens) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Стоимость */}
              <div className="pt-2 border-t border-border/50">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Стоимость:</span>
                  <span className="font-mono text-green-600">
                    {(() => {
                      // Примерные цены для разных моделей (в долларах за 1M токенов)
                      const modelPricing: Record<
                        string,
                        { input: number; output: number }
                      > = {
                        'gpt-4o': { input: 2.5, output: 10.0 },
                        'gpt-4o-mini': { input: 0.15, output: 0.6 },
                        'o1-preview': { input: 15.0, output: 60.0 },
                        'o1-mini': { input: 3.0, output: 12.0 },
                      };

                      const pricing =
                        modelPricing[analytics.resolvedModelId] ||
                        modelPricing['gpt-4o-mini'];
                      const inputCost =
                        (analytics.inputTokens / 1000000) * pricing.input;
                      const outputCost =
                        (analytics.outputTokens / 1000000) * pricing.output;
                      const totalCost = inputCost + outputCost;

                      return totalCost > 0 ? `$${totalCost.toFixed(4)}` : '—';
                    })()}
                  </span>
                </div>
              </div>
            </div>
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
                {analytics.reasoningSteps.map((step, _index) => (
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
