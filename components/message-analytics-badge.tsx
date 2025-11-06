'use client';

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Clock, Zap, Cpu, Activity, Wrench } from 'lucide-react';
import type { MessageAnalytics } from '@/lib/db/schema';

interface MessageAnalyticsBadgeProps {
  analytics: MessageAnalytics | null;
}

export function MessageAnalyticsBadge({
  analytics,
}: MessageAnalyticsBadgeProps) {
  const [open, setOpen] = useState(false);

  if (!analytics) {
    return null;
  }

  const contextPercent = analytics.contextWindowUtilizationPercent;
  const hasToolCalls = analytics.toolCalls && analytics.toolCalls.length > 0;
  const hasReasoning =
    analytics.reasoningSteps && analytics.reasoningSteps.length > 0;

  return (
    <>
      <Badge
        variant="outline"
        className="cursor-pointer hover:bg-orange-50 dark:hover:bg-slate-800 transition-colors text-xs gap-1"
        onClick={() => setOpen(true)}
      >
        <Activity className="h-3 w-3" />
        {analytics.totalTokens.toLocaleString()} токенов
        {analytics.durationMs > 0 && (
          <>
            {' · '}
            {(analytics.durationMs / 1000).toFixed(1)}с
          </>
        )}
      </Badge>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Аналитика сообщения</DialogTitle>
            <DialogDescription>
              Детальная статистика генерации ответа
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* Модель */}
            <div className="rounded-lg border p-3">
              <div className="flex items-center gap-2 text-sm font-medium mb-2">
                <Cpu className="h-4 w-4 text-orange-500" />
                Модель
              </div>
              <div className="space-y-1 text-sm text-muted-foreground">
                <div>
                  <span className="font-medium">ID:</span>{' '}
                  {analytics.resolvedModelId}
                </div>
                <div>
                  <span className="font-medium">Конфиг:</span>{' '}
                  {analytics.modelId}
                </div>
              </div>
            </div>

            {/* Токены */}
            <div className="rounded-lg border p-3">
              <div className="flex items-center gap-2 text-sm font-medium mb-2">
                <Zap className="h-4 w-4 text-orange-500" />
                Использование токенов
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <span className="text-muted-foreground">Входные:</span>{' '}
                  <span className="font-mono">
                    {analytics.inputTokens.toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Выходные:</span>{' '}
                  <span className="font-mono">
                    {analytics.outputTokens.toLocaleString()}
                  </span>
                </div>
                {analytics.reasoningTokens > 0 && (
                  <div className="col-span-2">
                    <span className="text-muted-foreground">Reasoning:</span>{' '}
                    <span className="font-mono text-purple-600">
                      {analytics.reasoningTokens.toLocaleString()}
                    </span>
                  </div>
                )}
                {analytics.cachedInputTokens > 0 && (
                  <div className="col-span-2">
                    <span className="text-muted-foreground">Кэш:</span>{' '}
                    <span className="font-mono text-green-600">
                      {analytics.cachedInputTokens.toLocaleString()}
                    </span>
                  </div>
                )}
                <div className="col-span-2 pt-2 border-t">
                  <span className="text-muted-foreground">Всего:</span>{' '}
                  <span className="font-mono font-medium">
                    {analytics.totalTokens.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>

            {/* Контекстное окно */}
            <div className="rounded-lg border p-3">
              <div className="flex items-center gap-2 text-sm font-medium mb-2">
                <Activity className="h-4 w-4 text-orange-500" />
                Контекстное окно
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">
                    Использовано:{' '}
                    {analytics.contextWindowUsedTokens.toLocaleString()} /{' '}
                    {analytics.contextWindowMaxTokens.toLocaleString()}
                  </span>
                  <span
                    className={`font-medium ${
                      contextPercent > 80
                        ? 'text-red-600'
                        : contextPercent > 50
                          ? 'text-orange-600'
                          : 'text-green-600'
                    }`}
                  >
                    {contextPercent}%
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      contextPercent > 80
                        ? 'bg-red-500'
                        : contextPercent > 50
                          ? 'bg-orange-500'
                          : 'bg-green-500'
                    }`}
                    style={{ width: `${Math.min(contextPercent, 100)}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Время генерации */}
            <div className="rounded-lg border p-3">
              <div className="flex items-center gap-2 text-sm font-medium mb-2">
                <Clock className="h-4 w-4 text-orange-500" />
                Производительность
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <span className="text-muted-foreground">Общее время:</span>{' '}
                  <span className="font-mono">
                    {(analytics.durationMs / 1000).toFixed(2)}с
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Первый токен:</span>{' '}
                  <span className="font-mono">
                    {(analytics.firstTokenMs / 1000).toFixed(2)}с
                  </span>
                </div>
                <div className="col-span-2">
                  <span className="text-muted-foreground">Завершение:</span>{' '}
                  <span className="font-mono">{analytics.finishReason}</span>
                </div>
              </div>
            </div>

            {/* Tool Calls */}
            {hasToolCalls && (
              <div className="rounded-lg border p-3">
                <div className="flex items-center gap-2 text-sm font-medium mb-2">
                  <Wrench className="h-4 w-4 text-orange-500" />
                  Вызовы инструментов ({analytics.toolCalls.length})
                </div>
                <div className="space-y-2">
                  {analytics.toolCalls.map((tool, idx) => (
                    <div
                      key={idx}
                      className="text-xs border rounded p-2 bg-slate-50 dark:bg-slate-900"
                    >
                      <div className="font-mono font-medium">{tool.name}</div>
                      <div className="text-muted-foreground">
                        {tool.durationMs}ms
                        {tool.error && (
                          <span className="text-red-600 ml-2">
                            ⚠️ {tool.error}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Reasoning Steps */}
            {hasReasoning && (
              <div className="rounded-lg border p-3">
                <div className="flex items-center gap-2 text-sm font-medium mb-2">
                  <Activity className="h-4 w-4 text-purple-500" />
                  Шаги рассуждения ({analytics.reasoningSteps.length})
                </div>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {analytics.reasoningSteps.map((step, idx) => (
                    <div
                      key={idx}
                      className="text-xs border rounded p-2 bg-purple-50 dark:bg-purple-950/20"
                    >
                      <div className="font-medium text-purple-700 dark:text-purple-400">
                        Шаг {step.step}
                      </div>
                      <div className="text-muted-foreground mt-1">
                        {step.content}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Параметры */}
            {(analytics.temperature !== null ||
              analytics.maxOutputTokens !== null) && (
              <div className="rounded-lg border p-3">
                <div className="text-sm font-medium mb-2">Параметры</div>
                <div className="space-y-1 text-sm text-muted-foreground">
                  {analytics.temperature !== null && (
                    <div>
                      <span className="font-medium">Temperature:</span>{' '}
                      {(analytics.temperature / 100).toFixed(2)}
                    </div>
                  )}
                  {analytics.maxOutputTokens !== null && (
                    <div>
                      <span className="font-medium">Max tokens:</span>{' '}
                      {analytics.maxOutputTokens}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Ошибки */}
            {analytics.errorMessage && (
              <div className="rounded-lg border border-red-200 bg-red-50 dark:bg-red-950/20 p-3">
                <div className="text-sm font-medium text-red-700 dark:text-red-400 mb-1">
                  Ошибка
                </div>
                <div className="text-xs text-red-600 dark:text-red-300 font-mono">
                  {analytics.errorMessage}
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
