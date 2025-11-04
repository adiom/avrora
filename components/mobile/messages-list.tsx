'use client';

import { useEffect, useRef } from 'react';
import type { UIMessage } from '@/lib/types/messages';
import { MessageBubble } from './message-bubble';

interface MessagesListProps {
  messages: UIMessage[];
  isStreaming: boolean;
}

/**
 * MessagesList - компонент для отображения списка сообщений
 * Автоматически прокручивает вниз при новых сообщениях
 * Поддерживает плавную прокрутку
 */
export function MessagesList({ messages, isStreaming }: MessagesListProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    const scrollToBottom = () => {
      if (messagesEndRef.current) {
        messagesEndRef.current.scrollIntoView({
          behavior: 'smooth',
          block: 'end',
        });
      }
    };

    // Small delay to ensure DOM is updated
    const timeoutId = setTimeout(scrollToBottom, 100);
    return () => clearTimeout(timeoutId);
  }, [messages, isStreaming]);

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="text-center space-y-3 max-w-md">
          <div className="w-16 h-16 mx-auto rounded-full bg-gradient-to-br from-orange-400 via-pink-400 to-purple-500 flex items-center justify-center text-white text-2xl font-bold shadow-lg">
            А
          </div>
          <h2 className="text-xl font-semibold text-slate-800 dark:text-slate-200">
            Начните разговор с Авророй
          </h2>
          <p className="text-sm text-muted-foreground">
            Задайте вопрос или отправьте сообщение ниже
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="flex-1 overflow-y-auto overscroll-contain py-4"
      style={{
        WebkitOverflowScrolling: 'touch',
      }}
    >
      <div className="w-full">
        {messages.map((message, index) => {
          const isLastMessage = index === messages.length - 1;
          const showStreaming = isLastMessage && isStreaming && message.role === 'assistant';

          return (
            <MessageBubble
              key={message.id || index}
              message={message}
              isStreaming={showStreaming}
            />
          );
        })}
        <div ref={messagesEndRef} />
      </div>
    </div>
  );
}
