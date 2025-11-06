import { cookies } from 'next/headers';
import { HomePage } from '@/components/home-page';
import { ModelManager } from '@/lib/ai/model-manager';
import { generateUUID } from '@/lib/utils';
import DataStreamHandler from '@/components/data-stream-handler';
import { auth } from '../(auth)/auth';
import { redirect } from 'next/navigation';
import {
  // getAreaMeta, // DISABLED: Area removed
  getRecentChatsForUser
} from '@/lib/db/queries';
import type { AreaMeta } from '@/lib/types/area';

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
  const resolvedSearchParams = await searchParams;
  const areaIdParam = resolvedSearchParams?.areaId;
  let areaId =
    typeof areaIdParam === 'string'
      ? areaIdParam
      : Array.isArray(areaIdParam)
        ? areaIdParam[0]
        : undefined;

  // DISABLED: Area removed
  /*
  let areaMeta: AreaMeta | undefined;

  if (areaId) {
    const areaMetaData = await getAreaMeta({
      areaId: areaId,
      userId: session.user.id,
    });

    if (areaMetaData) {
      areaMeta = areaMetaData;
    } else {
      areaId = undefined;
    }
  }
  */
  const areaMeta = undefined; // DISABLED: Area removed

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
        areaMeta={areaMeta}
        areaId={areaId}
        recentChats={recentChats}
      />
      <DataStreamHandler id={id} />
    </>
  );
}
