'use client';

import { useState, useCallback } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import type { Session } from 'next-auth';
import type { UIMessage } from '@/lib/types/messages';
import { generateUUID } from '@/lib/utils';
import { MessagesList } from './messages-list';
import { SimpleChatInput } from './simple-chat-input';
import { SmartSuggestions } from './smart-suggestions';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useRouter } from 'next/navigation';

interface MobileChatPageProps {
  session: Session;
  chatId: string;
  initialModel: string;
}

/**
 * MobileChatPage - главный компонент для мобильного тестового чата
 *
 * Особенности:
 * - Минимальный дизайн для удобного тестирования на мобильных
 * - Полная интеграция с AI SDK v5
 * - Поддержка всех Aurora tools через /api/chat
 * - Автоматическое сохранение в БД
 * - Стриминг ответов в реальном времени
 * - Умные подсказки от памяти Авроры
 */
export function MobileChatPage({
  session,
  chatId,
  initialModel,
}: MobileChatPageProps) {
  const router = useRouter();
  const [input, setInput] = useState('');

  // AI SDK v5 useChat hook with /api/chat endpoint
  const {
    messages,
    sendMessage,
    status,
    stop,
    setMessages,
  } = useChat<UIMessage>({
    transport: new DefaultChatTransport({ api: '/api/chat' }),
    id: chatId,
    onFinish: async ({ messages: finishedMessages }) => {
      console.log('Chat completed with messages:', finishedMessages.length);
    },
    onError: (error) => {
      console.error('Chat error:', error);
    },
  });

  const isStreaming = status === 'streaming';

  // Handle message submission
  const handleSubmit = useCallback(() => {
    const trimmedInput = input.trim();
    if (!trimmedInput) return;

    // Create user message with parts format (AI SDK v5)
    const userMessage: UIMessage = {
      id: generateUUID(),
      role: 'user',
      parts: [{ type: 'text', text: trimmedInput }],
      createdAt: new Date(),
    };

    // Send message with model and chat configuration
    sendMessage(userMessage, {
      body: {
        id: chatId,
        message: {
          id: userMessage.id,
          createdAt: userMessage.createdAt,
          role: 'user',
          parts: userMessage.parts,
        },
        selectedChatModel: initialModel,
        selectedVisibilityType: 'private',
      },
    });

    // Clear input
    setInput('');
  }, [input, chatId, initialModel, sendMessage]);

  // Handle suggestion click
  const handleSuggestionSelect = useCallback(
    (suggestion: { action: string }) => {
      setInput(suggestion.action);
    },
    [],
  );

  return (
    <div className="h-dvh flex flex-col bg-gradient-to-br from-orange-50 to-rose-50 dark:from-slate-900 dark:to-slate-800" data-testid="mobile-chat-page">
      {/* Header */}
      <div className="flex-shrink-0 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-orange-200/50 dark:border-slate-700 px-3 py-3" data-testid="mobile-chat-header">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => router.push('/')}
            className="h-9 w-9 rounded-full"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>

          <div className="flex-1">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-400 via-pink-400 to-purple-500 flex items-center justify-center text-white text-sm font-bold">
                А
              </div>
              <div>
                <h1 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Avrora
                </h1>
                <p className="text-xs text-muted-foreground">
                  {isStreaming ? 'Печатает...' : 'В сети'}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <div className="px-2 py-1 rounded-full bg-orange-100 dark:bg-orange-900/30 text-xs text-orange-700 dark:text-orange-300">
              Тест
            </div>
          </div>
        </div>
      </div>

      {/* Messages Area */}
      <MessagesList messages={messages} isStreaming={isStreaming} />

      {/* Smart Suggestions (only show when no messages) */}
      {messages.length === 0 && (
        <SmartSuggestions
          chatId={chatId}
          onSelect={handleSuggestionSelect}
          className="flex-shrink-0"
        />
      )}

      {/* Input Area */}
      <div className="flex-shrink-0 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-t border-orange-200/50 dark:border-slate-700">
        <SimpleChatInput
          input={input}
          setInput={setInput}
          onSubmit={handleSubmit}
          status={status}
          stop={stop}
          disabled={false}
        />
      </div>
    </div>
  );
}
