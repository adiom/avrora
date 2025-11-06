import { notFound } from 'next/navigation';
import {
  getMessageWithAnalytics,
  // getAreasForMessage // DISABLED: Area removed
} from '@/lib/db/queries';
import { MessagePortalWrapper } from './client-wrapper';
import type {
  MessageAuthor,
  MessageContent,
  MessageMeta,
} from '@/lib/types/messages';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import { auth } from '@/app/(auth)/auth';

interface PageProps {
  params: Promise<{ uuid: string }>;
}

export default async function MessagePage({ params }: PageProps) {
  const { uuid } = await params;
  const session = await auth();

  // Один оптимизированный запрос
  const messageData = await getMessageWithAnalytics({ id: uuid });

  if (!messageData) {
    notFound();
  }

  const message = messageData;
  const analytics = messageData.analytics;

  // DISABLED: Area removed
  /*
  // Получаем комнаты где используется сообщение (если авторизован)
  let messageAreas: Array<{ area: any; addedAt: Date }> = [];
  if (session?.user?.id) {
    try {
      messageAreas = await getAreasForMessage({
        messageId: uuid,
        userId: session.user.id,
      });
    } catch (error) {
      console.error('Failed to get areas for message:', error);
    }
  }
  */
  const messageAreas: Array<{ area: any; addedAt: Date }> = []; // DISABLED: Area removed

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
    chatId: message.chatId,
    analytics: analytics
      ? {
          usage: {
            inputTokens: analytics.inputTokens,
            outputTokens: analytics.outputTokens,
            totalTokens: analytics.totalTokens,
          },
          modelId: analytics.modelId,
        }
      : undefined,
    areas: messageAreas.map((r) => ({
      id: r.area.id,
      name: r.area.name,
      addedAt: r.addedAt,
    })),
  };

  return (
    <div className="container mx-auto p-8 max-w-4xl">
      <div className="mb-6 flex gap-2 flex-wrap">
        <Button variant="ghost" asChild>
          <Link href="/avrora">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Назад
          </Link>
        </Button>
        {message.chatId && (
          <Button variant="ghost" asChild>
            <Link href={`/chat/${message.chatId}`}>Открыть чат</Link>
          </Button>
        )}
        {messageAreas.length > 0 && (
          <div className="flex gap-2 ml-auto">
            <span className="text-sm text-muted-foreground self-center">
              В комнатах:
            </span>
            {messageAreas.slice(0, 3).map((r) => (
              <Button key={r.area.id} variant="outline" size="sm" asChild>
                <Link href={`/areas/${r.area.id}`}>
                  {r.area.icon} {r.area.name}
                </Link>
              </Button>
            ))}
          </div>
        )}
      </div>

      <MessagePortalWrapper
        author={author}
        content={content}
        uuid={uuid}
        meta={meta}
        userId={session?.user?.id}
      />
    </div>
  );
}
