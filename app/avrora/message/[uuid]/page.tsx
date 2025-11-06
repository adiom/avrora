import { notFound } from 'next/navigation';
import { getMessageWithAnalytics } from '@/lib/db/queries';
import { MessagePortalWrapper } from './client-wrapper';
import type {
  MessageAuthor,
  MessageContent,
  MessageMeta,
} from '@/lib/types/messages';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';

interface PageProps {
  params: Promise<{ uuid: string }>;
}

export default async function MessagePage({ params }: PageProps) {
  const { uuid } = await params;
  //const session = await auth();

  // Один оптимизированный запрос
  const messageData = await getMessageWithAnalytics({ id: uuid });

  if (!messageData) {
    notFound();
  }

  const message = messageData;
  const analytics = messageData.analytics;

  const _messageAreas: Array<{ area: any; addedAt: Date }> = []; // DISABLED: Area removed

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
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
    {/* Header */}
    <div className="sticky top-0 z-10 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200/50 dark:border-slate-800/50">
      <div className="container mx-auto px-4 py-3 max-w-4xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              asChild
              className="hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Link href="/avrora" className="flex items-center gap-2">
                <ArrowLeft className="h-4 w-4" />
                <span className="hidden sm:inline">Назад</span>
              </Link>
            </Button>

            {message.chatId && (
              <Button
                variant="outline"
                size="sm"
                asChild
                className="hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Link href={`/chat/${message.chatId}`} className="flex items-center gap-2">
                  <span>Открыть чат</span>
                  <ArrowLeft className="h-4 w-4 rotate-180" />
                </Link>
              </Button>
            )}
          </div>

          {/* Page title */}
          <div className="flex-1 text-center">
            <h1 className="text-sm font-medium text-slate-600 dark:text-slate-400">
              Сообщение
            </h1>
          </div>

          {/* Placeholder for future actions */}
          <div className="w-20"></div>
        </div>
      </div>
    </div>

    {/* Content */}
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
        <MessagePortalWrapper
          author={author}
          content={content}
          uuid={uuid}
          meta={meta}
          userId={undefined}
        />
      </div>
    </div>
  </div>
  );
}
