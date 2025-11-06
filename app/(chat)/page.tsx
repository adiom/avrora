import { cookies } from 'next/headers';
import { HomePage } from '@/components/home-page';
import { ModelManager } from '@/lib/ai/model-manager';
import { generateUUID } from '@/lib/utils';
import DataStreamHandler from '@/components/data-stream-handler';
import { auth } from '../(auth)/auth';
import { redirect } from 'next/navigation';
import { getRecentChatsForUser } from '@/lib/db/queries';

export default async function Page({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const session = await auth();

  if (!session) {
    redirect('/login');
  }

  const id = generateUUID();
  const _resolvedSearchParams = await searchParams;

  const cookieStore = await cookies();
  const modelIdFromCookie = cookieStore.get('chat-model');

  // Используем ModelManager для безопасной санитизации cookie
  const chatModel = ModelManager.sanitizeCookie(
    modelIdFromCookie?.value,
    session.user.type,
  );

  // Получаем недавние чаты пользователя
  const recentChats = await getRecentChatsForUser({
    userId: session.user.id,
    limit: 5,
  });

  return (
    <>
      <HomePage
        session={session}
        initialChatModel={chatModel}
        initialVisibilityType="private"
        recentChats={recentChats}
      />
      <DataStreamHandler id={id} />
    </>
  );
}
