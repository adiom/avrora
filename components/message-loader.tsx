'use client';

import { notFound } from 'next/navigation';
import useSWR from 'swr';
import { toast } from 'sonner';
import { MessageBlock } from './message-block';
import type { MessageAuthor, MessageContent, MessageMeta } from '@/lib/types/messages';

const fetcher = (url: string) => fetch(url).then((res) => res.json());

interface MessageLoaderProps {
  uuid: string;
  chatId?: string;
}

export function MessageLoader({ uuid, chatId }: MessageLoaderProps) {
  const { data: message, error: messageError, isLoading: isMessageLoading } = useSWR(
    `/api/message/${uuid}`,
    fetcher
  );

  const { data: analytics, error: analyticsError, isLoading: isAnalyticsLoading } = useSWR(
    message ? `/api/analytics/message/${uuid}` : null,
    fetcher
  );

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

  const handleAddToRoom = async () => {
    try {
      const response = await fetch('/api/rooms', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: `Сообщение от ${new Date().toLocaleDateString('ru-RU')}`,
          description: message?.parts?.find((p: any) => p.type === 'text')?.text?.slice(0, 200) || 'Сообщение из AVrora',
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to create room');
      }

      const room = await response.json();

      // Добавляем сообщение в комнату
      const addItemResponse = await fetch(`/api/rooms/${room.id}/items`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          resourceType: 'inbox_message',
          resourceId: uuid,
        }),
      });

      if (!addItemResponse.ok) {
        throw new Error('Failed to add message to room');
      }

      toast.success('Сообщение добавлено в комнату');
    } catch (error) {
      console.error('Error adding message to room:', error);
      toast.error('Не удалось добавить сообщение в комнату');
    }
  };

  const handleMove = () => {
    // TODO: реализовать перемещение сообщения
    console.log('Move message:', uuid);
    toast.info('Функция перемещения будет доступна скоро');
  };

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
      onAddToRoom={handleAddToRoom}
      onMove={handleMove}
    />
  );
}
