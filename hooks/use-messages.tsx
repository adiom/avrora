import { useState, useEffect, useCallback } from 'react';
import { useScrollToBottom } from './use-scroll-to-bottom';
import type { UseChatHelpers } from '@ai-sdk/react';
import type { ChatMessage } from '@/lib/types';

export function useMessages({
  chatId,
  status,
  initialMessages = [],
  onLoadMore,
}: {
  chatId: string;
  status: UseChatHelpers['status'];
  initialMessages?: ChatMessage[];
  onLoadMore?: (
    cursor?: string,
  ) => Promise<{ messages: ChatMessage[]; hasMore: boolean }>;
}) {
  const {
    containerRef,
    endRef,
    isAtBottom,
    scrollToBottom,
    onViewportEnter,
    onViewportLeave,
  } = useScrollToBottom();

  const [hasSentMessage, setHasSentMessage] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [allMessages, setAllMessages] =
    useState<ChatMessage[]>(initialMessages);
  const [hasMore, setHasMore] = useState(true);

  useEffect(() => {
    if (chatId) {
      scrollToBottom('instant');
      setHasSentMessage(false);
      setAllMessages(initialMessages);
    }
  }, [chatId, scrollToBottom, initialMessages]);

  useEffect(() => {
    if (status === 'submitted') {
      setHasSentMessage(true);
    }
  }, [status]);

  const loadMoreMessages = useCallback(async () => {
    if (!onLoadMore || isLoadingMore || !hasMore) {
      return;
    }

    setIsLoadingMore(true);
    try {
      const oldestMessage = allMessages[0];
      const cursor = oldestMessage?.id;

      const result = await onLoadMore(cursor);

      if (result.messages.length > 0) {
        setAllMessages((prev) => [...result.messages, ...prev]);
        setHasMore(result.hasMore);
      } else {
        setHasMore(false);
      }
    } catch (error) {
      console.error('❌ Error loading more messages:', error);
    } finally {
      setIsLoadingMore(false);
    }
  }, [onLoadMore, isLoadingMore, hasMore, allMessages]);

  const handleScroll = useCallback(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    // Если пользователь скроллит вверх и находится в верхней части контейнера
    if (
      container.scrollTop < 100 &&
      !isLoadingMore &&
      hasMore &&
      allMessages.length > 0
    ) {
      loadMoreMessages();
    }
  }, [isLoadingMore, hasMore, allMessages.length, loadMoreMessages]);

  useEffect(() => {
    const container = containerRef.current;
    if (container) {
      // Throttle scroll event для производительности
      let timeoutId: NodeJS.Timeout | null = null;
      const throttledScroll = () => {
        if (timeoutId) {
          return;
        }
        timeoutId = setTimeout(() => {
          handleScroll();
          timeoutId = null;
        }, 150);
      };

      container.addEventListener('scroll', throttledScroll);
      return () => {
        container.removeEventListener('scroll', throttledScroll);
        if (timeoutId) {
          clearTimeout(timeoutId);
        }
      };
    }
  }, [handleScroll]);

  return {
    containerRef,
    endRef,
    isAtBottom,
    scrollToBottom,
    onViewportEnter,
    onViewportLeave,
    hasSentMessage,
    allMessages,
    setAllMessages,
    isLoadingMore,
    hasMore,
    loadMoreMessages,
  };
}
