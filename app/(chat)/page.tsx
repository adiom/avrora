import { cookies } from 'next/headers';

import { Chat } from '@/components/chat';
import { DEFAULT_CHAT_MODEL } from '@/lib/ai/models';
import { generateUUID } from '@/lib/utils';
import { DataStreamHandler } from '@/components/data-stream-handler';
import { auth } from '../(auth)/auth';
import { redirect } from 'next/navigation';
import { getRoomMeta } from '@/lib/db/queries';
import type { RoomMeta } from '@/lib/types/project';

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

  if (!modelIdFromCookie) {
    return (
      <>
        <Chat
          key={id}
          id={id}
          initialMessages={[]}
          initialChatModel={DEFAULT_CHAT_MODEL}
          initialVisibilityType="private"
          isReadonly={false}
          session={session}
          autoResume={false}
          roomMeta={roomMeta}
          roomId={roomId}
        />
        <DataStreamHandler id={id} />
      </>
    );
  }

  return (
    <>
      <Chat
        key={id}
        id={id}
        initialMessages={[]}
        initialChatModel={modelIdFromCookie.value}
        initialVisibilityType="private"
        isReadonly={false}
        session={session}
        autoResume={false}
        roomMeta={roomMeta}
        roomId={roomId}
      />
      <DataStreamHandler id={id} />
    </>
  );
}
