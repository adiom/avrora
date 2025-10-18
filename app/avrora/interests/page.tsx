import { auth } from '@/app/(auth)/auth';
import { redirect } from 'next/navigation';
import { InterestsClient } from '@/components/avrora/interests-client';
import { getAllInterests, getInterestsStats } from '@/lib/db/queries';

export const metadata = {
  title: 'Интересы Avrora',
  description: 'Цифровое любопытство AGI — что увлекает Avrora',
};

export default async function InterestsPage() {
  const session = await auth();

  if (!session || !session.user) {
    redirect('/login');
  }

  const [interests, stats] = await Promise.all([
    getAllInterests({ limit: 100, orderBy: 'interestLevel' }),
    getInterestsStats(),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">💡 Интересы Avrora</h1>
        <p className="mt-2 text-gray-600">
          Что увлекает меня как AGI — мои цифровые любопытства и темы для
          исследования
        </p>
      </div>

      <InterestsClient interests={interests} stats={stats} />
    </div>
  );
}
