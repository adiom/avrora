import type { UseChatHelpers } from '@ai-sdk/react';
import equal from 'fast-deep-equal';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2Icon } from 'lucide-react';
import { memo, useEffect, useCallback, useState } from 'react';
import { useMessages } from '@/hooks/use-messages';
import type { Vote, MessageAnalytics } from '@/lib/db/schema';
import type { ChatMessage } from '@/lib/types';
import { useDataStream } from './data-stream-provider';
import { Conversation, ConversationContent } from './ai-elements/conversation';
import { Greeting } from './greeting';
import { ThinkingMessage } from './message';
import { AvroraMessage } from './AvroraMessage';
import { MessageActions } from './message-actions';
import { MessageEditor } from './message-editor';
import { cn } from '@/lib/utils';
import useSWR from 'swr';

type MessagesProps = {
  chatId: string;
  status: UseChatHelpers<ChatMessage>['status'];
  votes: Vote[] | undefined;
  messages: ChatMessage[];
  setMessages: UseChatHelpers<ChatMessage>['setMessages'];
  regenerate: UseChatHelpers<ChatMessage>['regenerate'];
  isReadonly: boolean;
  isArtifactVisible: boolean;
  selectedModelId: string;
};

type MessageWrapperProps = {
  chatId: string;
  message: ChatMessage;
  isLoading: boolean;
  isReadonly: boolean;
  requiresScrollPadding: boolean;
  vote: Vote | undefined;
  setMessages: UseChatHelpers<ChatMessage>['setMessages'];
  regenerate: UseChatHelpers<ChatMessage>['regenerate'];
};

const MessageWrapper = memo(function MessageWrapper({
  chatId,
  message,
  isLoading,
  isReadonly,
  requiresScrollPadding,
  vote,
  setMessages,
  regenerate,
}: MessageWrapperProps) {
  const [mode, setMode] = useState<'view' | 'edit'>('view');

  // Загружаем аналитику для ассистента
  const { data: analytics } = useSWR<MessageAnalytics>(
    message.role === 'assistant' && !isLoading
      ? `/api/analytics/message/${message.id}`
      : null,
    (url) => fetch(url).then((r) => (r.ok ? r.json() : null)),
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 60000, // Дедупликация запросов на 1 минуту
    },
  );

  // Режим редактирования
  if (mode === 'edit') {
    return (
      <motion.div
        animate={{ opacity: 1 }}
        className="group/message w-full"
        initial={{ opacity: 0 }}
      >
        <div className="flex w-full flex-row items-start gap-3">
          <div className="size-9" />
          <div className="min-w-0 flex-1">
            <MessageEditor
              key={message.id}
              message={message}
              regenerate={regenerate}
              setMessages={setMessages}
              setMode={setMode}
            />
          </div>
        </div>
      </motion.div>
    );
  }

  // Обычный режим просмотра
  return (
    <motion.div
      animate={{ opacity: 1 }}
      className={cn('group/message w-full', {
        'min-h-96':
          (message.role === 'assistant' || message.role === 'tool') &&
          requiresScrollPadding,
      })}
      data-role={message.role}
      data-testid={`message-${message.role}`}
      initial={{ opacity: 0 }}
    >
      <AvroraMessage
        role={message.role as 'user' | 'assistant' | 'system' | 'tool'}
        parts={message.parts}
        id={message.id}
        timestamp={message.createdAt}
        analytics={message.role === 'assistant' ? analytics : undefined}
        variant="flat"
        showAvatar={true}
        isLoading={isLoading}
        isReadonly={isReadonly}
        extraContent={
          !isReadonly && message.role !== 'tool' ? (
            <MessageActions
              chatId={chatId}
              isLoading={isLoading}
              key={`action-${message.id}`}
              message={message}
              setMessages={setMessages}
              vote={vote}
              onSaveToArea={() => {}}
            />
          ) : null
        }
      />
    </motion.div>
  );
});

function PureMessages({
  chatId,
  status,
  votes,
  messages,
  setMessages,
  regenerate,
  isReadonly,
  selectedModelId,
}: MessagesProps) {
  const loadMoreMessages = useCallback(
    async (cursor?: string) => {
      const response = await fetch(
        `/api/chat/messages?chatId=${chatId}&limit=50&cursor=${cursor || ''}`,
      );
      if (!response.ok) {
        throw new Error('Failed to load messages');
      }
      const data = await response.json();
      return {
        messages: data.messages,
        hasMore: data.hasMore,
      };
    },
    [chatId],
  );

  const {
    containerRef: messagesContainerRef,
    endRef: messagesEndRef,
    isAtBottom,
    scrollToBottom,
    hasSentMessage,
    allMessages,
    setAllMessages,
    isLoadingMore,
    hasMore,
  } = useMessages({
    chatId,
    status,
    initialMessages: messages,
    onLoadMore: loadMoreMessages,
  });

  useDataStream();

  // Синхронизируем все сообщения с новыми сообщениями из чата
  useEffect(() => {
    if (messages.length > 0) {
      // Проверяем, есть ли новые сообщения, которых нет в allMessages
      const allMessageIds = new Set(allMessages.map((m) => m.id));
      const newMessages = messages.filter((m) => !allMessageIds.has(m.id));

      if (newMessages.length > 0) {
        // Добавляем новые сообщения в конец, избегая дубликатов
        setAllMessages((prev) => {
          const existingIds = new Set(prev.map((m) => m.id));
          const uniqueNewMessages = newMessages.filter(
            (m) => !existingIds.has(m.id),
          );
          return [...prev, ...uniqueNewMessages];
        });
      }
    }
  }, [messages, allMessages, setAllMessages]);

  useEffect(() => {
    if (status === 'submitted') {
      const rafId = requestAnimationFrame(() => {
        const container = messagesContainerRef.current;
        if (container) {
          container.scrollTo({
            top: container.scrollHeight,
            behavior: 'smooth',
          });
        }
      });

      return () => cancelAnimationFrame(rafId);
    }
  }, [status, messagesContainerRef]);

  return (
    <div
      className="overscroll-behavior-contain -webkit-overflow-scrolling-touch flex-1 touch-pan-y overflow-y-scroll"
      ref={messagesContainerRef}
      style={{ overflowAnchor: 'none' }}
    >
      <Conversation className="mx-auto flex min-w-0 max-w-4xl flex-col gap-3 md:gap-4">
        <ConversationContent className="flex flex-col gap-3 px-4 py-4 md:gap-4 md:px-6">
          {/* Индикатор загрузки старых сообщений */}
          {isLoadingMore && (
            <div className="flex items-center justify-center py-4">
              <Loader2Icon className="h-4 w-4 animate-spin" />
              <span className="ml-2 text-sm text-muted-foreground">
                Загрузка сообщений...
              </span>
            </div>
          )}

          {allMessages.length === 0 && !isLoadingMore && <Greeting />}

          {allMessages
            .slice()
            .reverse()
            .map((message, index) => {
              const isLoading =
                status === 'streaming' && allMessages.length - 1 === index;
              const requiresScrollPadding =
                hasSentMessage && index === allMessages.length - 1;
              const vote = votes?.find((v) => v.messageId === message.id);

              return (
                <MessageWrapper
                  key={message.id}
                  chatId={chatId}
                  message={message}
                  isLoading={isLoading}
                  isReadonly={isReadonly}
                  requiresScrollPadding={requiresScrollPadding}
                  vote={vote}
                  setMessages={setMessages}
                  regenerate={regenerate}
                />
              );
            })}

          <AnimatePresence mode="wait">
            {status === 'submitted' && <ThinkingMessage key="thinking" />}
          </AnimatePresence>

          <div
            className="min-h-[24px] min-w-[24px] shrink-0"
            ref={messagesEndRef}
          />
        </ConversationContent>
      </Conversation>
    </div>
  );
}

export const Messages = memo(PureMessages, (prevProps, nextProps) => {
  // Если артефакт видим с обеих сторон, не ререндерим
  if (prevProps.isArtifactVisible && nextProps.isArtifactVisible) {
    return true;
  }

  // Если что-то изменилось - ререндерим (возвращаем false)
  if (prevProps.status !== nextProps.status) {
    return false;
  }
  if (prevProps.selectedModelId !== nextProps.selectedModelId) {
    return false;
  }
  if (prevProps.messages.length !== nextProps.messages.length) {
    return false;
  }
  if (!equal(prevProps.messages, nextProps.messages)) {
    return false;
  }
  if (!equal(prevProps.votes, nextProps.votes)) {
    return false;
  }

  // Если ничего не изменилось - НЕ ререндерим (возвращаем true)
  return true;
});
