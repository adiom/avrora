import { auth } from '@/app/(auth)/auth';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { avroraContent } from '@/lib/db/schema';
import { desc } from 'drizzle-orm';
import { AnimatedStatCard } from '@/components/avrora/animated-stat-card';

export const metadata = {
  title: 'Контент Avrora',
  description: 'Контент, созданный Avrora — статьи, заметки и исследования',
};

export default async function ContentPage() {
  const session = await auth();

  if (!session?.user) {
    redirect('/login');
  }

  const content = await db
    .select()
    .from(avroraContent)
    .orderBy(desc(avroraContent.createdAt))
    .limit(50);

  const publishedContent = content.filter((c) => c.status === 'published');
  const draftContent = content.filter((c) => c.status === 'draft');

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">📝 Контент Avrora</h1>
        <p className="mt-2 text-gray-600">
          Статьи, заметки и исследования, созданные Avrora
        </p>
      </div>

      {/* Stats */}
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <AnimatedStatCard
          value={content.length}
          label="Всего контента"
          icon="📚"
          gradient="from-blue-50 to-cyan-50"
        />
        <AnimatedStatCard
          value={publishedContent.length}
          label="Опубликовано"
          icon="✅"
          gradient="from-green-50 to-emerald-50"
        />
        <AnimatedStatCard
          value={draftContent.length}
          label="Черновиков"
          icon="📝"
          gradient="from-orange-50 to-yellow-50"
        />
      </div>

      {/* Content list */}
      <div className="space-y-4">
        {content.length === 0 ? (
          <div className="rounded-lg border border-dashed border-gray-300 p-8 text-center">
            <p className="text-gray-500">
              Пока нет контента. Avrora начнёт создавать контент во время
              рефлексий.
            </p>
          </div>
        ) : (
          content.map((item) => (
            <div
              key={item.id}
              className="rounded-lg border bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
            >
              <div className="mb-3 flex items-start justify-between">
                <div className="flex-1">
                  <div className="mb-2 flex items-center gap-2">
                    <span
                      className={`rounded px-2 py-1 text-xs font-medium ${
                        item.status === 'published'
                          ? 'bg-green-100 text-green-800'
                          : 'bg-yellow-100 text-yellow-800'
                      }`}
                    >
                      {item.status === 'published'
                        ? '✓ Опубликовано'
                        : '📝 Черновик'}
                    </span>
                    <span className="rounded bg-blue-100 px-2 py-1 text-xs font-medium text-blue-800">
                      {item.type}
                    </span>
                  </div>
                  <h2 className="mb-2 text-xl font-semibold text-gray-900">
                    {item.title}
                  </h2>
                </div>
                <div className="text-right text-sm text-gray-500">
                  {new Date(item.createdAt).toLocaleDateString('ru-RU', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </div>
              </div>

              {item.summary && (
                <p className="mb-4 text-gray-600">{item.summary}</p>
              )}

              {item.content && (
                <div className="mb-4 rounded-lg bg-gray-50 p-4">
                  <p className="line-clamp-3 text-sm text-gray-700">
                    {item.content}
                  </p>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
