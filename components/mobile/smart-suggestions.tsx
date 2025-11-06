'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Sparkles, Brain } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Suggestion {
  id: string;
  title: string;
  label: string;
  action: string;
  isFromMemory?: boolean;
}

interface SmartSuggestionsProps {
  chatId: string;
  onSelect: (suggestion: Suggestion) => void;
  className?: string;
}

/**
 * SmartSuggestions - компонент для отображения умных подсказок от Авроры
 *
 * Показывает два типа подсказок:
 * 1. Из памяти Авроры (отмечены иконкой мозга)
 * 2. На основе контекста текущего разговора
 *
 * Подсказки загружаются через API /api/aurora-suggestions
 */
export function SmartSuggestions({
  chatId,
  onSelect,
  className,
}: SmartSuggestionsProps) {
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Загружаем подсказки от Авроры
    async function loadSuggestions() {
      try {
        setLoading(true);

        // Получаем базовые подсказки от Авроры из её памяти
        const response = await fetch('/api/aurora-suggestions');

        if (response.ok) {
          const data = await response.json();

          // Преобразуем данные в формат для UI
          const aurorasuggestions: Suggestion[] = (data?.suggestions || [])
            .slice(0, 3)
            .map((s: any) => ({
              id: s.id,
              title: s.title,
              label: s.label,
              action: s.action,
              isFromMemory: true,
            }));

          // TODO: Добавить подсказки на основе контекста разговора
          // Можно использовать последние сообщения chatId для генерации
          // контекстных подсказок через searchAvroraMemory

          setSuggestions(aurorasuggestions);
        } else {
          // Fallback: статические подсказки
          setSuggestions([
            {
              id: '1',
              title: 'Расскажи о себе',
              label: 'Интересы',
              action:
                'Расскажи мне о своих интересах и о том, чем ты увлекаешься',
              isFromMemory: false,
            },
            {
              id: '2',
              title: 'Помощь с задачей',
              label: 'AI помощник',
              action: 'Помоги мне разобраться с задачей',
              isFromMemory: false,
            },
            {
              id: '3',
              title: 'Что нового?',
              label: 'Новости',
              action: 'Расскажи что-нибудь интересное, что ты недавно узнала',
              isFromMemory: false,
            },
          ]);
        }
      } catch (error) {
        console.error('Failed to load suggestions:', error);
        setSuggestions([]);
      } finally {
        setLoading(false);
      }
    }

    loadSuggestions();
  }, [chatId]);

  if (loading) {
    return (
      <div className={cn('flex items-center justify-center p-4', className)}>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Sparkles className="w-4 h-4 animate-pulse" />
          <span>Загрузка подсказок...</span>
        </div>
      </div>
    );
  }

  if (suggestions.length === 0) {
    return null;
  }

  return (
    <div className={cn('w-full px-3 pb-3', className)}>
      <div className="flex items-center gap-2 mb-2 px-1">
        <Sparkles className="w-4 h-4 text-orange-500" />
        <span className="text-xs font-medium text-muted-foreground">
          Умные подсказки
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {suggestions.map((suggestion, index) => (
          <Button
            key={suggestion.id}
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onSelect(suggestion)}
            className={cn(
              'h-auto py-2 px-3 rounded-full text-xs border transition-all duration-200 hover:scale-105',
              suggestion.isFromMemory
                ? 'border-purple-300 bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-900/30'
                : 'border-orange-300 bg-orange-50 dark:bg-orange-900/20 text-orange-700 dark:text-orange-300 hover:bg-orange-100 dark:hover:bg-orange-900/30',
            )}
            data-testid={`mobile-suggestion-${index}`}
          >
            <div className="flex items-center gap-1.5">
              {suggestion.isFromMemory && (
                <Brain className="w-3 h-3 flex-shrink-0" />
              )}
              <span className="whitespace-nowrap">{suggestion.title}</span>
            </div>
          </Button>
        ))}
      </div>
    </div>
  );
}
