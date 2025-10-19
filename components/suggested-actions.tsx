'use client';

import { motion } from 'framer-motion';
import { Button } from './ui/button';
import { memo, useEffect, useState } from 'react';
import type { UseChatHelpers } from '@ai-sdk/react';
import type { VisibilityType } from './visibility-selector';

interface SuggestedActionsProps {
  chatId: string;
  sendMessage: UseChatHelpers['sendMessage'];
  selectedVisibilityType: VisibilityType;
}

interface AuroraSuggestion {
  id: string;
  title: string;
  label: string;
  action: string;
  isActive: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
}

function PureSuggestedActions({
  chatId,
  sendMessage,
  selectedVisibilityType,
}: SuggestedActionsProps) {
  const [suggestedActions, setSuggestedActions] = useState<AuroraSuggestion[]>(
    [],
  );
  const [isLoading, setIsLoading] = useState(true);

  // Fallback предложения на случай ошибки
  const fallbackActions = [
    {
      id: 'fallback-1',
      title: 'Нарисуй словами',
      label: 'чувства города',
      action: 'Если бы у города были чувства, какими они были бы?',
      isActive: true,
      order: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'fallback-2',
      title: 'Представь диалог',
      label: 'чайник и тостер',
      action: 'Представь диалог между чайником и тостером на кухне ночью.',
      isActive: true,
      order: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'fallback-3',
      title: 'Объясни через метафору',
      label: 'интернет как океан',
      action: 'Объясни интернет как океан: кто там рыбы, а кто акулы?',
      isActive: true,
      order: 2,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];

  useEffect(() => {
    const fetchSuggestions = async () => {
      try {
        const response = await fetch('/api/aurora-suggestions');
        if (response.ok) {
          const data = await response.json();
          setSuggestedActions(data.suggestions || []);
        } else {
          setSuggestedActions(fallbackActions);
        }
      } catch (error) {
        console.error('Ошибка загрузки предложений:', error);
        setSuggestedActions(fallbackActions);
      } finally {
        setIsLoading(false);
      }
    };

    fetchSuggestions();
  }, []);

  if (isLoading) {
    return (
      <div
        data-testid="suggested-actions"
        className="grid sm:grid-cols-2 gap-2 w-full"
      >
        {[...Array(6)].map((_, index) => (
          <div
            key={`loading-skeleton-${index}`}
            className={`animate-pulse bg-muted rounded-xl px-4 py-3.5 h-16 ${
              index > 1 ? 'hidden sm:block' : 'block'
            }`}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      data-testid="suggested-actions"
      className="grid sm:grid-cols-2 gap-2 w-full"
    >
      {suggestedActions.map((suggestedAction, index) => (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          transition={{ delay: 0.05 * index }}
          key={`suggested-action-${suggestedAction.id}`}
          className={index > 1 ? 'hidden sm:block' : 'block'}
        >
          <Button
            variant="ghost"
            onClick={async () => {
              window.history.replaceState({}, '', `/chat/${chatId}`);

              sendMessage({
                id: crypto.randomUUID(),
                role: 'user',
                parts: [{ type: 'text', text: suggestedAction.action }],
              });
            }}
            className="text-left border rounded-xl px-4 py-3.5 text-sm flex-1 gap-1 sm:flex-col w-full h-auto justify-start items-start hover:bg-muted/50 transition-colors"
          >
            <span className="font-medium">{suggestedAction.title}</span>
            <span className="text-muted-foreground">
              {suggestedAction.label}
            </span>
          </Button>
        </motion.div>
      ))}
    </div>
  );
}

export const SuggestedActions = memo(
  PureSuggestedActions,
  (prevProps, nextProps) => {
    if (prevProps.chatId !== nextProps.chatId) return false;
    if (prevProps.selectedVisibilityType !== nextProps.selectedVisibilityType)
      return false;

    return true;
  },
);
