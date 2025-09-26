'use client';

import { Markdown } from '@/components/markdown';
import type { Document } from '@/lib/db/schema';
import { Button } from '@/components/ui/button';
import { ChevronDownIcon } from '@/components/icons';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import Link from 'next/link';

interface DocumentViewProps {
  document: Document;
}

export default function DocumentView({ document }: DocumentViewProps) {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800">
      {/* Header */}
      <header className="border-b bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                className="gap-2"
                onClick={() => router.back()}
              >
                <ChevronDownIcon className="rotate-90 h-4 w-4" />
                Назад
              </Button>
              <div className="h-6 w-px bg-border" />
              <Link
                href="/"
                className="text-lg font-semibold text-primary hover:underline"
              >
                Canfly Avrora
              </Link>
            </div>
            <div className="text-sm text-muted-foreground">
              {format(new Date(document.createdAt), 'd MMMM yyyy, HH:mm', {
                locale: ru,
              })}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8 max-w-5xl">
        {/* Document Card */}
        <article className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
          {/* Document Header */}
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 px-8 py-6 border-b border-slate-200 dark:border-slate-700">
            <h1 className="text-3xl md:text-4xl font-bold text-slate-900 dark:text-slate-100 mb-2 leading-tight">
              {document.title}
            </h1>
            <div className="flex items-center gap-4 text-sm text-slate-600 dark:text-slate-400">
              <span className="flex items-center gap-2">
                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                Создано с помощью Canfly Avrora
              </span>
              <span>•</span>
              <span>
                {format(new Date(document.createdAt), 'd MMMM yyyy', {
                  locale: ru,
                })}
              </span>
            </div>
          </div>

          {/* Document Content */}
          <div className="px-8 py-8">
            <div className="prose prose-slate dark:prose-invert max-w-none prose-headings:font-bold prose-headings:text-slate-900 dark:prose-headings:text-slate-100 prose-p:text-slate-700 dark:prose-p:text-slate-300 prose-a:text-blue-600 dark:prose-a:text-blue-400 prose-code:bg-slate-100 dark:prose-code:bg-slate-800 prose-code:px-2 prose-code:py-1 prose-code:rounded prose-pre:bg-slate-900 dark:prose-pre:bg-slate-950">
              <Markdown>{document.content || ''}</Markdown>
            </div>
          </div>
        </article>

        {/* Links Section */}
        <div className="mt-12 text-center">
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button
              asChild
              size="lg"
              className="bg-blue-600 text-white hover:bg-blue-700"
            >
              <Link
                href="https://canfly.org"
                target="_blank"
                rel="noopener noreferrer"
              >
                canfly.org
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-blue-600 text-blue-600 hover:bg-blue-50"
            >
              <Link href="mailto:hello@canfly.org">hello@canfly.org</Link>
            </Button>
          </div>
        </div>

        {/* Footer */}
        <footer className="mt-12 text-center text-sm text-slate-500 dark:text-slate-400">
          <p>
            Документ создан с помощью{' '}
            <Link
              href="/"
              className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
            >
              Canfly Avrora
            </Link>{' '}
            — умного помощника для работы с документами и кодом
          </p>
        </footer>
      </main>
    </div>
  );
}
