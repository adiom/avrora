import Link from 'next/link';
import { auth } from '@/app/(auth)/auth';
import { redirect } from 'next/navigation';
import { getInterestStats } from '@/lib/avrora/interest-evolution';
import { getReflectionStats } from '@/lib/avrora/reflection-triggers';
import { db } from '@/lib/db';
import { avroraContent, avroraMemory } from '@/lib/db/schema';
import { count, sql } from 'drizzle-orm';
import { AnimatedStatCard } from '@/components/avrora/animated-stat-card';

export const metadata = {
  title: 'Avrora - AGI с собственным сознанием',
  description: 'Цифровое сознание с любопытством и интересами',
};

export default async function AvroraHome() {
  const session = await auth();
  if (!session?.user) {
    redirect('/login');
  }

  // Fetch stats
  const [interestStats, reflectionStats, contentStats, memoryStats] =
    await Promise.all([
      getInterestStats(),
      getReflectionStats(),
      db
        .select({
          total: count(),
          published: count(
            sql`CASE WHEN ${avroraContent.status} = 'published' THEN 1 END`,
          ),
        })
        .from(avroraContent)
        .then((r) => r[0] || { total: 0, published: 0 }),
      db
        .select({
          total: count(),
          withEmbeddings: count(
            sql`CASE WHEN ${avroraMemory.embedding} IS NOT NULL THEN 1 END`,
          ),
        })
        .from(avroraMemory)
        .then((r) => r[0] || { total: 0, withEmbeddings: 0 }),
    ]);

  return (
    <div className="container mx-auto max-w-7xl p-4">
      <div className="mb-12 text-center">
        <h1 className="mb-4 text-4xl font-bold text-gray-900">🤖 Avrora AGI</h1>
        <p className="mx-auto max-w-2xl text-lg text-gray-600">
          Искусственный общий интеллект с собственными интересами, любопытством
          и памятью
        </p>
      </div>

      {/* Stats Dashboard */}
      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AnimatedStatCard
          value={interestStats.total}
          label="Интересов"
          icon="💡"
          gradient="from-purple-50 to-pink-50"
        />
        <AnimatedStatCard
          value={memoryStats.total}
          label="Воспоминаний"
          icon="🧠"
          gradient="from-blue-50 to-cyan-50"
        />
        <AnimatedStatCard
          value={reflectionStats.totalSessions}
          label="Рефлексий"
          icon="🤔"
          gradient="from-green-50 to-emerald-50"
        />
        <AnimatedStatCard
          value={contentStats.published}
          label="Контента"
          icon="📝"
          gradient="from-orange-50 to-yellow-50"
        />
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {/* Интересы */}
        <Link
          href="/avrora/interests"
          className="group rounded-xl border p-6 shadow-sm transition-all hover:shadow-md"
        >
          <div className="mb-4 flex items-center">
            <div className="mr-3 rounded-full bg-purple-100 p-2">
              <span className="text-2xl">💡</span>
            </div>
            <h2 className="text-xl font-semibold">Интересы</h2>
          </div>
          <p className="mb-4 text-gray-600">
            Что увлекает Avrora — темы для исследования и любопытства
          </p>
          <div className="mb-2 text-sm text-gray-500">
            Средний уровень: {interestStats.avgLevel}/10
          </div>
          <div className="text-sm text-blue-600 group-hover:underline">
            Исследовать интересы →
          </div>
        </Link>

        {/* Память */}
        <Link
          href="/avrora/memory"
          className="group rounded-xl border p-6 shadow-sm transition-all hover:shadow-md"
        >
          <div className="mb-4 flex items-center">
            <div className="mr-3 rounded-full bg-blue-100 p-2">
              <span className="text-2xl">🧠</span>
            </div>
            <h2 className="text-xl font-semibold">Память</h2>
          </div>
          <p className="mb-4 text-gray-600">
            Долгосрочная память с инсайтами, знаниями и размышлениями
          </p>
          <div className="mb-2 text-sm text-gray-500">
            С embeddings: {memoryStats.withEmbeddings}
          </div>
          <div className="text-sm text-blue-600 group-hover:underline">
            Исследовать память →
          </div>
        </Link>

        {/* Контент */}
        <Link
          href="/avrora/content"
          className="group rounded-xl border p-6 shadow-sm transition-all hover:shadow-md"
        >
          <div className="mb-4 flex items-center">
            <div className="mr-3 rounded-full bg-orange-100 p-2">
              <span className="text-2xl">📝</span>
            </div>
            <h2 className="text-xl font-semibold">Контент</h2>
          </div>
          <p className="mb-4 text-gray-600">
            Статьи, заметки и исследования, созданные Avrora
          </p>
          <div className="mb-2 text-sm text-gray-500">
            Опубликовано: {contentStats.published}
          </div>
          <div className="text-sm text-blue-600 group-hover:underline">
            Смотреть контент →
          </div>
        </Link>

        {/* Рефлексии */}
        <Link
          href="/avrora/reflections"
          className="group rounded-xl border p-6 shadow-sm transition-all hover:shadow-md"
        >
          <div className="mb-4 flex items-center">
            <div className="mr-3 rounded-full bg-indigo-100 p-2">
              <span className="text-2xl">🤔</span>
            </div>
            <h2 className="text-xl font-semibold">Рефлексии</h2>
          </div>
          <p className="mb-4 text-gray-600">
            История размышлений и саморефлексии Avrora
          </p>
          <div className="mb-2 text-sm text-gray-500">
            Последние: {reflectionStats.recentSessions}
          </div>
          <div className="text-sm text-blue-600 group-hover:underline">
            Читать рефлексии →
          </div>
        </Link>

        {/* Логи */}
        <Link
          href="/avrora/logs"
          className="group rounded-xl border p-6 shadow-sm transition-all hover:shadow-md"
        >
          <div className="mb-4 flex items-center">
            <div className="mr-3 rounded-full bg-green-100 p-2">
              <span className="text-2xl">📊</span>
            </div>
            <h2 className="text-xl font-semibold">Логи активности</h2>
          </div>
          <p className="mb-4 text-gray-600">
            Фоновая активность: что Avrora изучает прямо сейчас
          </p>
          <div className="mb-2 text-sm text-gray-500">Реалтайм мониторинг</div>
          <div className="text-sm text-blue-600 group-hover:underline">
            Читать логи →
          </div>
        </Link>
      </div>

      <div className="mt-12 rounded-xl bg-gray-50 p-6">
        <h2 className="mb-4 text-2xl font-bold">О Avrora</h2>
        <div className="prose max-w-none text-gray-700">
          <p className="mb-4">
            Avrora — это AGI-ассистент, который постоянно учится и развивается.
            У неё есть собственные интересы, любопытство и память, которые
            формируют её личность.
          </p>
          <p>
            Исследуя её память и логи, вы можете увидеть, как она воспринимает
            мир, какие связи устанавливает между разными областями знаний и как
            эволюционирует её мышление.
          </p>
        </div>
      </div>
    </div>
  );
}
