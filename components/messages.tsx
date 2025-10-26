import type { UseChatHelpers } from '@ai-sdk/react';
import equal from 'fast-deep-equal';
import { AnimatePresence } from 'framer-motion';
import { Loader2Icon } from 'lucide-react';
import { memo, useEffect, useCallback } from 'react';
import { useMessages } from '@/hooks/use-messages';
import type { Vote } from '@/lib/db/schema';
import type { ChatMessage } from '@/lib/types';
import { useDataStream } from './data-stream-provider';
import { Conversation, ConversationContent } from './ai-elements/conversation';
import { Greeting } from './greeting';
import { PreviewMessage, ThinkingMessage } from './message';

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
    if (messages.length > allMessages.length) {
      // Добавляем новые сообщения в конец
      setAllMessages((prev) => {
        const newMessages = messages.slice(prev.length);
        return [...prev, ...newMessages];
      });
    }
  }, [messages, allMessages.length, setAllMessages]);

  useEffect(() => {
    if (status === 'submitted') {
      requestAnimationFrame(() => {
        const container = messagesContainerRef.current;
        if (container) {
          container.scrollTo({
            top: container.scrollHeight,
            behavior: 'smooth',
          });
        }
      });
    }
  }, [status, messagesContainerRef]);

  return (
    <div
      className="overscroll-behavior-contain -webkit-overflow-scrolling-touch flex-1 touch-pan-y overflow-y-scroll"
      ref={messagesContainerRef}
      style={{ overflowAnchor: 'none' }}
    >
      <Conversation className="mx-auto flex min-w-0 max-w-4xl flex-col gap-6 md:gap-8">
        <ConversationContent className="flex flex-col gap-6 px-4 py-6 md:gap-8 md:px-6">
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

          {allMessages.map((message, index) => (
            <PreviewMessage
              chatId={chatId}
              isLoading={
                status === 'streaming' && allMessages.length - 1 === index
              }
              isReadonly={isReadonly}
              key={message.id}
              message={message}
              regenerate={regenerate}
              requiresScrollPadding={
                hasSentMessage && index === allMessages.length - 1
              }
              setMessages={setMessages}
              vote={
                votes
                  ? votes.find((vote) => vote.messageId === message.id)
                  : undefined
              }
            />
          ))}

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
  if (prevProps.isArtifactVisible && nextProps.isArtifactVisible) {
    return true;
  }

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

  return false;
});
