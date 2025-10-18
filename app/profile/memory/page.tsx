import { auth } from '@/app/(auth)/auth';
import { redirect } from 'next/navigation';
import { getAllMemories, getMemoryStats } from '@/lib/db/queries';
import { UserMemoryClient } from './user-memory-client';

export default async function UserMemoryPage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect('/login');
  }

  // Получаем пользовательскую память
  const [memories, stats] = await Promise.all([
    getAllMemories({
      limit: 50,
      offset: 0,
      userId: session.user.id,
      orderBy: 'date',
    }),
    getMemoryStats(session.user.id),
  ]);

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">🧠 Моя память</h1>
        <p className="text-gray-600">
          Управление персональной памятью - что Avrora знает обо мне
        </p>
      </div>

      <UserMemoryClient
        initialMemories={memories}
        initialStats={stats}
        userId={session.user.id}
      />
    </div>
  );
}
