'use client';

import { memo } from 'react';
import type { UIMessage } from '@/lib/types/messages';
import { cn } from '@/lib/utils';
import { Loader2 } from 'lucide-react';
import { ToolCallBadge } from './tool-call-badge';

interface MessageBubbleProps {
  message: UIMessage;
  isStreaming?: boolean;
}

/**
 * MessageBubble - компонент для отображения одного сообщения
 * Поддерживает text, file, reasoning, tool-call, tool-result части сообщения
 * Показывает индикатор потоковой загрузки и вызовы инструментов
 */
export const MessageBubble = memo(function MessageBubble({
  message,
  isStreaming = false,
}: MessageBubbleProps) {
  const isUser = message.role === 'user';
  const isAssistant = message.role === 'assistant';

  return (
    <div
      className={cn(
        'flex w-full mb-4 px-3',
        isUser ? 'justify-end' : 'justify-start',
      )}
      data-testid={`mobile-message-${message.id}`}
    >
      <div
        className={cn(
          'flex gap-3 max-w-[85%]',
          isUser ? 'flex-row-reverse' : 'flex-row',
        )}
      >
        {/* Avatar */}
        <div
          className={cn(
            'flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold',
            isUser
              ? 'bg-gradient-to-br from-blue-400 to-indigo-500 text-white'
              : 'bg-gradient-to-br from-orange-400 via-pink-400 to-purple-500 text-white',
          )}
        >
          {isUser ? 'Я' : 'А'}
        </div>

        {/* Message Content */}
        <div className="flex flex-col gap-1 min-w-0">
          {/* Author Name */}
          <div
            className={cn(
              'text-xs font-medium text-muted-foreground',
              isUser ? 'text-right' : 'text-left',
            )}
          >
            {isUser ? 'Вы' : 'Avrora'}
          </div>

          {/* Bubble */}
          <div
            className={cn(
              'rounded-2xl px-4 py-3 shadow-sm',
              isUser
                ? 'bg-blue-500 text-white rounded-tr-sm'
                : 'bg-white/90 dark:bg-slate-800/90 backdrop-blur-sm text-slate-900 dark:text-slate-100 rounded-tl-sm border border-orange-200/50 dark:border-slate-700',
            )}
          >
            {/* Text Parts */}
            {message.parts?.map((part, index) => {
              if (part.type === 'text') {
                return (
                  <div
                    key={index}
                    className={cn(
                      'text-sm leading-relaxed whitespace-pre-wrap break-words',
                      isUser
                        ? 'text-white'
                        : 'text-slate-800 dark:text-slate-200',
                    )}
                  >
                    {part.text}
                  </div>
                );
              }

              if (part.type === 'file') {
                const url = part.url || '';
                const isImage = url.match(/\.(jpg|jpeg|png|gif|webp)$/i);

                return (
                  <div key={index} className="mt-2">
                    {isImage ? (
                      <img
                        src={url}
                        alt="Attached"
                        className="max-w-full h-auto rounded-lg"
                      />
                    ) : (
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={cn(
                          'inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm',
                          isUser
                            ? 'bg-blue-600 hover:bg-blue-700'
                            : 'bg-orange-100 dark:bg-slate-700 hover:bg-orange-200 dark:hover:bg-slate-600',
                        )}
                      >
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828L18 9.828a4 4 0 10-5.657-5.657L6.343 10.172a6 6 0 108.485 8.485L20 13.657"
                          />
                        </svg>
                        Файл
                      </a>
                    )}
                  </div>
                );
              }

              if (part.type === 'reasoning' && isAssistant) {
                return (
                  <details key={index} className="mt-2">
                    <summary className="cursor-pointer text-xs text-purple-600 dark:text-purple-400 hover:text-purple-700 dark:hover:text-purple-300">
                      💭 Размышления
                    </summary>
                    <div className="mt-2 p-2 bg-purple-50/50 dark:bg-purple-900/20 rounded-lg text-xs text-purple-800 dark:text-purple-200 whitespace-pre-wrap">
                      {part.text || part.reasoning || ''}
                    </div>
                  </details>
                );
              }

              if (part.type === 'tool-call') {
                return (
                  <div key={index} className="mt-2">
                    <ToolCallBadge
                      toolName={part.toolName}
                      args={part.args}
                      state="call"
                    />
                  </div>
                );
              }

              if (part.type === 'tool-result') {
                return (
                  <div key={index} className="mt-2">
                    <ToolCallBadge
                      toolName={part.toolName}
                      args={part.args}
                      result={part.result}
                      state="result"
                    />
                  </div>
                );
              }

              return null;
            })}

            {/* Streaming Indicator */}
            {isStreaming && isAssistant && (
              <div className="flex items-center gap-2 mt-2 text-xs text-orange-500 dark:text-orange-400">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Печатает...</span>
              </div>
            )}
          </div>

          {/* Timestamp */}
          {message.createdAt && (
            <div
              className={cn(
                'text-xs text-muted-foreground',
                isUser ? 'text-right' : 'text-left',
              )}
            >
              {new Date(message.createdAt).toLocaleTimeString('ru-RU', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
