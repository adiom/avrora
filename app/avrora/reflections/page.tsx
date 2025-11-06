import { auth } from '@/app/(auth)/auth';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { avroraReflectionSession } from '@/lib/db/schema';
import { desc } from 'drizzle-orm';
import Link from 'next/link';
import { ReflectionTimeline } from '@/components/avrora/reflection-timeline';
import { AnimatedStatCard } from '@/components/avrora/animated-stat-card';

export const metadata = {
  title: 'Рефлексии Avrora',
  description: 'История размышлений и рефлексий Avrora',
};

export default async function ReflectionsPage() {
  const session = await auth();

  if (!session?.user) {
    redirect('/login');
  }

  const reflections = await db
    .select()
    .from(avroraReflectionSession)
    .orderBy(desc(avroraReflectionSession.startedAt))
    .limit(50);

  const completedReflections = reflections.filter(
    (r) => r.status === 'completed',
  );
  const inProgressReflections = reflections.filter(
    (r) => r.status === 'in_progress',
  );

  const totalInsights = completedReflections.reduce(
    (sum, r) => sum + (r.insightsCreated || 0),
    0,
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">
          🤔 Рефлексии Avrora
        </h1>
        <p className="mt-2 text-gray-600">
          История размышлений, инсайтов и саморефлексии
        </p>
      </div>

      {/* Stats */}
      <div className="mb-8 grid gap-4 sm:grid-cols-4">
        <AnimatedStatCard
          value={reflections.length}
          label="Всего сессий"
          icon="💭"
          gradient="from-purple-50 to-pink-50"
        />
        <AnimatedStatCard
          value={completedReflections.length}
          label="Завершено"
          icon="✅"
          gradient="from-green-50 to-emerald-50"
        />
        <AnimatedStatCard
          value={inProgressReflections.length}
          label="В процессе"
          icon="⏳"
          gradient="from-orange-50 to-yellow-50"
        />
        <AnimatedStatCard
          value={totalInsights}
          label="Инсайтов"
          icon="💡"
          gradient="from-blue-50 to-cyan-50"
        />
      </div>

      {/* Timeline Visualization */}
      <ReflectionTimeline reflections={reflections} />

      {/* Reflections list */}
      <div className="space-y-4">
        {reflections.length === 0 ? (
          <div className="rounded-lg border border-dashed border-gray-300 p-8 text-center">
            <p className="text-gray-500">
              Пока нет рефлексий. Avrora начнёт размышлять по расписанию или по
              запросу.
            </p>
          </div>
        ) : (
          reflections.map((reflection) => {
            const duration = reflection.duration
              ? `${Math.floor(reflection.duration / 60)}м ${reflection.duration % 60}с`
              : 'в процессе';

            return (
              <Link
                key={reflection.id}
                href={`/chat/${reflection.chatId}`}
                className="block rounded-lg border bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
              >
                <div className="mb-3 flex items-start justify-between">
                  <div className="flex-1">
                    <div className="mb-2 flex items-center gap-2">
                      <span
                        className={`rounded px-2 py-1 text-xs font-medium ${
                          reflection.status === 'completed'
                            ? 'bg-green-100 text-green-800'
                            : 'bg-yellow-100 text-yellow-800'
                        }`}
                      >
                        {reflection.status === 'completed'
                          ? '✓ Завершена'
                          : '⏳ В процессе'}
                      </span>
                      <span className="rounded bg-purple-100 px-2 py-1 text-xs font-medium text-purple-800">
                        {reflection.triggerType}
                      </span>
                    </div>
                    <h2 className="mb-2 text-xl font-semibold text-gray-900">
                      {reflection.topic}
                    </h2>
                  </div>
                  <div className="text-right text-sm text-gray-500">
                    {new Date(reflection.startedAt).toLocaleDateString(
                      'ru-RU',
                      {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      },
                    )}
                  </div>
                </div>

                <div className="grid gap-4 text-sm text-gray-600 sm:grid-cols-3">
                  <div>
                    <span className="font-medium">Длительность:</span>{' '}
                    {duration}
                  </div>
                  <div>
                    <span className="font-medium">Инсайтов:</span>{' '}
                    {reflection.insightsCreated || 0}
                  </div>
                  {reflection.completedAt && (
                    <div>
                      <span className="font-medium">Завершена:</span>{' '}
                      {new Date(reflection.completedAt).toLocaleDateString(
                        'ru-RU',
                        {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        },
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-3 text-sm text-blue-600 hover:underline">
                  Открыть чат рефлексии →
                </div>
              </Link>
            );
          })
        )}
      </div>
    </div>
  );
}
