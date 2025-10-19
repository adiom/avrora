import { cookies } from 'next/headers';

import { Chat } from '@/components/chat';
import { HomePage } from '@/components/home-page';
import { DEFAULT_CHAT_MODEL } from '@/lib/ai/models';
import { generateUUID } from '@/lib/utils';
import { DataStreamHandler } from '@/components/data-stream-handler';
import { auth } from '../(auth)/auth';
import { redirect } from 'next/navigation';
import { getRoomMeta, getRecentChatsForUser } from '@/lib/db/queries';
import type { RoomMeta } from '@/lib/types/room';

export default async function Page(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const searchParams = await props.searchParams;
  const session = await auth();

  if (!session) {
    redirect('/login');
  }

  const id = generateUUID();
  const roomIdParam = searchParams?.roomId;
  let roomId = typeof roomIdParam === 'string' ? roomIdParam : undefined;

  let roomMeta: RoomMeta | undefined;

  if (roomId) {
    const roomMetaData = await getRoomMeta({
      roomId: roomId,
      userId: session.user.id,
    });

    if (roomMetaData) {
      roomMeta = roomMetaData;
    } else {
      roomId = undefined;
    }
  }

  const cookieStore = await cookies();
  const modelIdFromCookie = cookieStore.get('chat-model');
  const chatModel = modelIdFromCookie?.value || DEFAULT_CHAT_MODEL;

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
        roomMeta={roomMeta}
        roomId={roomId}
        recentChats={recentChats}
      />
      <DataStreamHandler id={id} />
    </>
  );
}
