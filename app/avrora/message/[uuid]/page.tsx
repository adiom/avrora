import { notFound } from 'next/navigation';
import { getMessageById } from '@/lib/db/queries';
import { MessageBlockClient } from '@/components/message-block-client';
import type { MessageAuthor, MessageContent, MessageMeta } from '@/lib/types/messages';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';

interface PageProps {
  params: Promise<{ uuid: string }>;
}

export default async function MessagePage({ params }: PageProps) {
  const { uuid } = await params;
  
  const messages = await getMessageById({ id: uuid });

  if (!messages || messages.length === 0) {
    notFound();
  }

  const message = messages[0];

  // Получаем аналитику если есть
  const analyticsResponse = await fetch(
    `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/api/analytics/message/${uuid}`,
    { cache: 'no-store' }
  ).catch(() => null);

  let analytics: any | null = null;
  if (analyticsResponse?.ok) {
    analytics = await analyticsResponse.json().catch(() => null);
  }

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
    analytics: analytics || undefined,
  };

  return (
    <div className="container mx-auto p-8 max-w-4xl">
      <div className="mb-6">
        <Button variant="ghost" asChild>
          <Link href="/avrora">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Назад
          </Link>
        </Button>
        {message.chatId && (
          <Button variant="ghost" asChild>
            <Link href={`/chat/${message.chatId}`}>
              Открыть чат
            </Link>
          </Button>
        )}
      </div>

      <MessageBlockClient
        author={author}
        content={content}
        uuid={uuid}
        meta={meta}
      />
    </div>
  );
}
