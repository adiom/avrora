'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { Loader2Icon, XIcon, CheckIcon, AlertCircleIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { UploadQueueItem } from '@/hooks/use-file-upload';
import { cn } from '@/lib/utils';

export interface UploadProgressProps {
  queue: UploadQueueItem[];
  onCancel?: (uploadId: string) => void;
}

export function UploadProgress({ queue, onCancel }: UploadProgressProps) {
  if (queue.length === 0) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 w-80 space-y-2">
      <AnimatePresence mode="popLayout">
        {queue.map((item) => (
          <motion.div
            key={item.id}
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 100, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className={cn(
              'bg-white dark:bg-slate-800 rounded-lg shadow-lg border p-3',
              item.status === 'error'
                ? 'border-red-300 dark:border-red-700'
                : item.status === 'completed'
                  ? 'border-green-300 dark:border-green-700'
                  : 'border-orange-200 dark:border-slate-600',
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                {/* Иконка статуса */}
                <div className="flex items-center gap-2 mb-1">
                  {item.status === 'uploading' && (
                    <Loader2Icon className="h-4 w-4 animate-spin text-orange-500" />
                  )}
                  {item.status === 'completed' && (
                    <CheckIcon className="h-4 w-4 text-green-500" />
                  )}
                  {item.status === 'error' && (
                    <AlertCircleIcon className="h-4 w-4 text-red-500" />
                  )}
                  <span className="text-sm font-medium truncate">
                    {item.name}
                  </span>
                </div>

                {/* Прогресс бар */}
                {item.status === 'uploading' && (
                  <div className="h-1.5 bg-gray-200 dark:bg-slate-700 rounded-full overflow-hidden">
                    <motion.div
                      className="h-full bg-gradient-to-r from-orange-500 to-rose-500"
                      initial={{ width: 0 }}
                      animate={{ width: `${item.progress}%` }}
                      transition={{ duration: 0.3 }}
                    />
                  </div>
                )}

                {/* Текст статуса */}
                <div className="mt-1 text-xs text-muted-foreground">
                  {item.status === 'uploading' &&
                    `Загрузка... ${item.progress}%`}
                  {item.status === 'completed' && 'Загружено'}
                  {item.status === 'error' && (item.error || 'Ошибка загрузки')}
                  {item.status === 'pending' && 'Ожидание...'}
                </div>
              </div>

              {/* Кнопка отмены */}
              {item.status === 'uploading' && onCancel && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 shrink-0"
                  onClick={() => onCancel(item.id)}
                >
                  <XIcon className="h-3 w-3" />
                </Button>
              )}
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
