'use client';

import { useState } from 'react';
import { ChevronDown, ChevronUp, Cpu, Check, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ToolCallBadgeProps {
  toolName: string;
  args?: Record<string, unknown>;
  result?: unknown;
  state?: 'call' | 'result' | 'partial-call';
  className?: string;
}

/**
 * ToolCallBadge - компактный компонент для отображения вызовов инструментов в мобильной версии
 *
 * Показывает:
 * - Название инструмента с иконкой
 * - Состояние (вызов, результат, в процессе)
 * - Expandable детали с аргументами и результатами
 */
export function ToolCallBadge({
  toolName,
  args,
  result,
  state = 'call',
  className,
}: ToolCallBadgeProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  // Определяем иконку и цвет в зависимости от состояния
  const getStateStyles = () => {
    switch (state) {
      case 'call':
        return {
          icon: Loader2,
          iconClass: 'animate-spin text-blue-600 dark:text-blue-400',
          bgClass:
            'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800',
          textClass: 'text-blue-700 dark:text-blue-300',
        };
      case 'result':
        return {
          icon: Check,
          iconClass: 'text-green-600 dark:text-green-400',
          bgClass:
            'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800',
          textClass: 'text-green-700 dark:text-green-300',
        };
      case 'partial-call':
        return {
          icon: Cpu,
          iconClass: 'text-orange-600 dark:text-orange-400',
          bgClass:
            'bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-800',
          textClass: 'text-orange-700 dark:text-orange-300',
        };
      default:
        return {
          icon: Cpu,
          iconClass: 'text-gray-600 dark:text-gray-400',
          bgClass:
            'bg-gray-50 dark:bg-gray-900/20 border-gray-200 dark:border-gray-800',
          textClass: 'text-gray-700 dark:text-gray-300',
        };
    }
  };

  const styles = getStateStyles();
  const Icon = styles.icon;

  // Форматируем название инструмента для отображения
  const displayName = toolName
    .replace(/-/g, ' ')
    .replace(/([A-Z])/g, ' $1')
    .trim()
    .split(' ')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');

  return (
    <div
      className={cn(
        'inline-flex flex-col rounded-lg border overflow-hidden transition-all duration-200',
        styles.bgClass,
        className,
      )}
    >
      {/* Header - всегда видимый */}
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex items-center gap-2 px-3 py-2 w-full text-left hover:opacity-80 transition-opacity"
      >
        <Icon className={cn('w-4 h-4 flex-shrink-0', styles.iconClass)} />
        <span className={cn('text-sm font-medium flex-1', styles.textClass)}>
          {displayName}
        </span>
        {(args || result) && (
          <div className="flex-shrink-0">
            {isExpanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </div>
        )}
      </button>

      {/* Детали - раскрываемые */}
      {isExpanded && (args || result) && (
        <div className="px-3 pb-3 space-y-2 border-t border-current/10">
          {/* Аргументы */}
          {args && (
            <div className="space-y-1">
              <div className="text-xs font-semibold opacity-70">Аргументы:</div>
              <div className="bg-black/5 dark:bg-white/5 rounded p-2 overflow-x-auto">
                <pre className="text-xs font-mono whitespace-pre-wrap break-words">
                  {JSON.stringify(args, null, 2)}
                </pre>
              </div>
            </div>
          )}

          {/* Результат */}
          {result && (
            <div className="space-y-1">
              <div className="text-xs font-semibold opacity-70">Результат:</div>
              <div className="bg-black/5 dark:bg-white/5 rounded p-2 overflow-x-auto">
                <pre className="text-xs font-mono whitespace-pre-wrap break-words">
                  {typeof result === 'string'
                    ? result
                    : JSON.stringify(result, null, 2)}
                </pre>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
