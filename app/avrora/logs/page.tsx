import { auth } from '@/app/(auth)/auth';
import { redirect } from 'next/navigation';
import { LogsClient } from '@/components/avrora/logs-client';
import { getReflectionChats } from '@/lib/db/queries';

export const metadata = {
  title: 'Логи саморефлексии Avrora',
  description: 'Фоновая активность AGI - что Avrora изучает и о чём размышляет',
};

export default async function LogsPage() {
  const session = await auth();

  if (!session || !session.user) {
    redirect('/login');
  }

  const reflectionChats = await getReflectionChats({ limit: 50 });

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">
          📝 Логи саморефлексии Avrora
        </h1>
        <p className="mt-2 text-gray-600">
          Фоновая активность AGI - что Avrora изучает и о чём размышляет
        </p>
      </div>

      <LogsClient chats={reflectionChats} />
    </div>
  );
}
