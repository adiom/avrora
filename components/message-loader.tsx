'use client';

import { notFound } from 'next/navigation';
import useSWR from 'swr';
import { MessageBlock } from './message-block';
import type {
  MessageAuthor,
  MessageContent,
  MessageMeta,
} from '@/lib/types/messages';

const fetcher = (url: string) => fetch(url).then((res) => res.json());

interface MessageLoaderProps {
  uuid: string;
  chatId?: string;
}

export function MessageLoader({ uuid, chatId }: MessageLoaderProps) {
  const {
    data: message,
    error: messageError,
    isLoading: isMessageLoading,
  } = useSWR(`/api/message/${uuid}`, fetcher);

  const {
    data: analytics,
    error: analyticsError,
    isLoading: isAnalyticsLoading,
  } = useSWR(message ? `/api/analytics/message/${uuid}` : null, fetcher);

  if (isMessageLoading || isAnalyticsLoading) {
    return (
      <div className="flex items-center justify-center min-h-64">
        <div className="text-lg">Загрузка...</div>
      </div>
    );
  }

  if (messageError || !message) {
    notFound();
  }

  const _handleAddToArea = async () => {};

  const handleMove = () => {};

  const author: MessageAuthor = {
    name: message.role === 'user' ? 'Вы' : 'Аврора',
    role: message.role as 'user' | 'assistant',
  };

  const content: MessageContent = {
    text: (message.parts as any[])?.find((p: any) => p.type === 'text')?.text,
    parts: message.parts as any[],
    attachments: (message.attachments as any[]) || [],
  };

  const meta: MessageMeta = {
    timestamp: message.createdAt,
    chatId: message.chatId || chatId,
    analytics: analytics || undefined,
  };

  return (
    <MessageBlock
      author={author}
      content={content}
      uuid={uuid}
      meta={meta}
      onMove={handleMove}
    />
  );
}
