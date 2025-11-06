'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Sparkles, ChevronRight, Folder, Tag, X } from 'lucide-react';

interface AvroraSuggestion {
  id: string;
  type: 'create-area' | 'tag-conversation' | 'export-chat';
  title: string;
  description: string;
  action: () => void;
}

interface AvroraSuggestionsPanelProps {
  contactName: string;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
}

export function AvroraSuggestionsPanel({
  contactName,
  isCollapsed = false,
  onToggleCollapse,
}: AvroraSuggestionsPanelProps) {
  const [suggestions] = useState<AvroraSuggestion[]>([
    {
      id: '1',
      type: 'create-area',
      title: 'Создать area из диалога',
      description: `Сохраните важные моменты переписки с ${contactName} в отдельный area для быстрого доступа`,
      action: () => {
        // TODO: Implement area creation
      },
    },
    {
      id: '2',
      type: 'tag-conversation',
      title: 'Добавить теги',
      description: 'Организуйте переписку с помощью тегов для удобного поиска',
      action: () => {
        // TODO: Implement tagging
      },
    },
  ]);

  const getIcon = (type: AvroraSuggestion['type']) => {
    switch (type) {
      case 'create-area':
        return <Folder className="w-4 h-4" />;
      case 'tag-conversation':
        return <Tag className="w-4 h-4" />;
      default:
        return <Sparkles className="w-4 h-4" />;
    }
  };

  if (isCollapsed) {
    return (
      <div className="w-12 border-l border-border/50 flex flex-col items-center py-4 bg-gradient-to-b from-background to-muted/10">
        <Button
          variant="ghost"
          size="icon"
          onClick={onToggleCollapse}
          className="hover:bg-blue-500/10"
        >
          <ChevronRight className="w-4 h-4 rotate-180" />
        </Button>
        <div className="mt-4 space-y-2">
          {suggestions.map((suggestion) => (
            <Button
              key={suggestion.id}
              variant="ghost"
              size="icon"
              className="w-8 h-8 text-blue-500 hover:bg-blue-500/10"
              title={suggestion.title}
            >
              {getIcon(suggestion.type)}
            </Button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="w-80 border-l border-border/50 flex flex-col bg-gradient-to-b from-background to-muted/10">
      {/* Заголовок */}
      <div className="p-4 border-b border-border/50 flex items-center justify-between bg-gradient-to-r from-background to-muted/20">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-gradient-to-r from-blue-500 to-purple-600 animate-pulse" />
          <h3 className="font-semibold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
            Подсказки Авроры
          </h3>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={onToggleCollapse}
          className="h-8 w-8 hover:bg-muted"
        >
          <ChevronRight className="w-4 h-4" />
        </Button>
      </div>

      {/* Подсказки */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {suggestions.length === 0 ? (
          <div className="text-center text-muted-foreground text-sm py-8">
            <Sparkles className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p>Пока нет подсказок</p>
          </div>
        ) : (
          suggestions.map((suggestion) => (
            <Card
              key={suggestion.id}
              className="p-4 space-y-3 hover:shadow-md transition-shadow bg-gradient-to-br from-background to-muted/30 border-border/50"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-lg bg-gradient-to-br from-blue-500/10 to-purple-500/10 text-blue-600">
                    {getIcon(suggestion.type)}
                  </div>
                  <div className="flex-1">
                    <h4 className="font-medium text-sm">{suggestion.title}</h4>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 -mt-1 -mr-1"
                >
                  <X className="w-3 h-3" />
                </Button>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {suggestion.description}
              </p>
              <Button
                size="sm"
                onClick={suggestion.action}
                className="w-full bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 shadow-sm text-xs"
              >
                Применить
                <ChevronRight className="w-3 h-3 ml-1" />
              </Button>
            </Card>
          ))
        )}
      </div>

      {/* Информация внизу */}
      <div className="p-4 border-t border-border/50 bg-gradient-to-r from-background to-muted/20">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Sparkles className="w-3 h-3 text-blue-500" />
          <span>Аврора анализирует диалог и предлагает действия</span>
        </div>
      </div>
    </div>
  );
}
