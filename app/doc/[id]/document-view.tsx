'use client';

import { Markdown } from '@/components/markdown';
import type { Document } from '@/lib/db/schema';
import { Button } from '@/components/ui/button';
import { ChevronDownIcon } from '@/components/icons';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';

interface DocumentViewProps {
  document: Document;
}

export default function DocumentView({ document }: DocumentViewProps) {
  const router = useRouter();

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <div className="mb-6">
        <Button variant="ghost" className="gap-2" onClick={() => router.back()}>
          <ChevronDownIcon className="rotate-90" />
          Назад
        </Button>
      </div>

      <div className="text-sm text-muted-foreground mb-4">
        canfly-avrora-2 может ошибаться
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
        <div className="flex justify-between items-start mb-6">
          <h1 className="text-3xl font-bold">{document.title}</h1>
          <div className="text-sm text-muted-foreground">
            {format(new Date(document.createdAt), 'd MMMM yyyy, HH:mm', {
              locale: ru,
            })}
          </div>
        </div>

        <div className="prose dark:prose-invert max-w-none">
          <Markdown>{document.content || ''}</Markdown>
        </div>
      </div>
    </div>
  );
}
