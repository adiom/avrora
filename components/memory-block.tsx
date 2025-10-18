'use client';

import { memo } from 'react';
import { cn } from '@/lib/utils';

interface MemoryBlockProps {
  children: string;
  className?: string;
}

const NonMemoizedMemoryBlock = ({ children, className }: MemoryBlockProps) => {
  // Проверяем, является ли это ответом из памяти
  const isMemoryResponse =
    children.includes('Не нашла ничего похожего в памяти') ||
    (children.includes('Нашла') && children.includes('воспоминаний')) ||
    (children.includes('🤔') && children.includes('памяти')) ||
    children.includes('памяти по запросу') ||
    children.includes('Воспоминание сохранено') ||
    children.includes('✅ Воспоминание сохранено');

  if (!isMemoryResponse) {
    return <>{children}</>;
  }

  return (
    <div
      className={cn(
        'border border-blue-200 bg-blue-50 rounded-lg p-4 my-4',
        'dark:border-blue-800 dark:bg-blue-950/50',
        className,
      )}
    >
      <div className="flex items-center gap-2 mb-2">
        <div className="w-2 h-2 bg-blue-500 rounded-full" />
        <span className="text-sm font-medium text-blue-700 dark:text-blue-300">
          Данные Avrora Memory
        </span>
      </div>
      <div className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
        {children
          .replace(/^["']|["']$/g, '') // Убираем кавычки в начале и конце
          .replace(/^🤔\s*/, '') // Убираем эмодзи
          .replace(/^✅\s*/, '') // Убираем галочку
          .trim()}
      </div>
    </div>
  );
};

export const MemoryBlock = memo(
  NonMemoizedMemoryBlock,
  (prevProps, nextProps) => prevProps.children === nextProps.children,
);
