'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2, Sparkles, CheckCircle, XCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface GenerateSuggestionsProps {
  onSuggestionsGenerated?: (count: number) => void;
}

interface GenerationStatus {
  isGenerating: boolean;
  status: 'idle' | 'generating' | 'success' | 'error';
  message: string;
  result?: {
    count: number;
    suggestions: Array<{
      title: string;
      label: string;
      action: string;
    }>;
  };
}

export function GenerateSuggestions({
  onSuggestionsGenerated,
}: GenerateSuggestionsProps) {
  const [status, setStatus] = useState<GenerationStatus>({
    isGenerating: false,
    status: 'idle',
    message: 'Готов к генерации новых предложений',
  });

  const generateSuggestions = async () => {
    setStatus({
      isGenerating: true,
      status: 'generating',
      message: 'Генерирую предложения на основе интересов Авроры...',
    });

    try {
      const response = await fetch('/api/aurora/update-suggestions-auto', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // Авторизация через токен Авроры
          Authorization: `Bearer ${process.env.NEXT_PUBLIC_AURORA_API_TOKEN || ''}`,
        },
      });

      if (!response.ok) {
        throw new Error(`Ошибка сервера: ${response.status}`);
      }

      const data = await response.json();

      setStatus({
        isGenerating: false,
        status: 'success',
        message: `Успешно сгенерировано ${data.count} предложений!`,
        result: {
          count: data.count,
          suggestions: data.suggestions || [],
        },
      });

      // Вызываем колбэк для уведомления родительского компонента
      if (onSuggestionsGenerated) {
        onSuggestionsGenerated(data.count);
      }

      // Автоматически сбрасываем статус через 3 секунды
      setTimeout(() => {
        setStatus({
          isGenerating: false,
          status: 'idle',
          message: 'Готов к генерации новых предложений',
        });
      }, 3000);
    } catch (error) {
      console.error('Ошибка генерации предложений:', error);

      setStatus({
        isGenerating: false,
        status: 'error',
        message: `Ошибка генерации: ${error instanceof Error ? error.message : 'Неизвестная ошибка'}`,
      });

      // Сбрасываем статус ошибки через 5 секунд
      setTimeout(() => {
        setStatus({
          isGenerating: false,
          status: 'idle',
          message: 'Готов к генерации новых предложений',
        });
      }, 5000);
    }
  };

  const getStatusIcon = () => {
    switch (status.status) {
      case 'generating':
        return <Loader2 className="h-4 w-4 animate-spin" />;
      case 'success':
        return <CheckCircle className="h-4 w-4 text-green-600" />;
      case 'error':
        return <XCircle className="h-4 w-4 text-red-600" />;
      default:
        return <Sparkles className="h-4 w-4" />;
    }
  };

  const getStatusColor = () => {
    switch (status.status) {
      case 'generating':
        return 'bg-blue-50 border-blue-200';
      case 'success':
        return 'bg-green-50 border-green-200';
      case 'error':
        return 'bg-red-50 border-red-200';
      default:
        return 'bg-gray-50 border-gray-200';
    }
  };

  return (
    <Card className={`transition-colors ${getStatusColor()}`}>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          {getStatusIcon()}
          Генерация предложений Авроры
        </CardTitle>
        <CardDescription>
          Создать новые креативные предложения на основе текущих интересов
          Авроры
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <p className="text-sm text-muted-foreground flex items-center gap-2">
              {getStatusIcon()}
              {status.message}
            </p>
          </div>

          <Button
            onClick={generateSuggestions}
            disabled={status.isGenerating || status.status === 'success'}
            variant={status.status === 'error' ? 'destructive' : 'default'}
            size="sm"
          >
            <AnimatePresence mode="wait">
              {status.isGenerating ? (
                <motion.div
                  key="generating"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  className="flex items-center gap-2"
                >
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Генерирую...
                </motion.div>
              ) : status.status === 'success' ? (
                <motion.div
                  key="success"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  className="flex items-center gap-2"
                >
                  <CheckCircle className="h-3 w-3" />
                  Готово!
                </motion.div>
              ) : status.status === 'error' ? (
                <motion.div
                  key="error"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  className="flex items-center gap-2"
                >
                  <XCircle className="h-3 w-3" />
                  Повторить
                </motion.div>
              ) : (
                <motion.div
                  key="idle"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  className="flex items-center gap-2"
                >
                  <Sparkles className="h-3 w-3" />
                  Сгенерировать
                </motion.div>
              )}
            </AnimatePresence>
          </Button>
        </div>

        {status.result && status.status === 'success' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-2"
          >
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground">
                Сгенерировано: {status.result.count}
              </span>
            </div>

            {status.result.suggestions.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">
                  Новые предложения:
                </p>
                <div className="grid gap-1">
                  {status.result.suggestions
                    .slice(0, 3)
                    .map((suggestion, index) => (
                      <div
                        key={`${suggestion.title}-${suggestion.label}`}
                        className="text-xs p-2 bg-muted/50 rounded border-l-2 border-primary/20"
                      >
                        <div className="font-medium">{suggestion.title}</div>
                        <div className="text-muted-foreground">
                          {suggestion.label}
                        </div>
                      </div>
                    ))}
                  {status.result.suggestions.length > 3 && (
                    <div className="text-xs text-muted-foreground text-center py-1">
                      ... и ещё {status.result.suggestions.length - 3}
                    </div>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        )}

        {status.status === 'error' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-3 bg-red-50 border border-red-200 rounded-md"
          >
            <p className="text-sm text-red-700">{status.message}</p>
          </motion.div>
        )}
      </CardContent>
    </Card>
  );
}
