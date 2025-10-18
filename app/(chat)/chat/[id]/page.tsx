import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';

import { auth } from '@/app/(auth)/auth';
import { Chat } from '@/components/chat';
import {
  getChatById,
  getMessagesByChatId,
  getRoomIdForChat,
  getRoomMeta,
} from '@/lib/db/queries';
import { DataStreamHandler } from '@/components/data-stream-handler';
import { DEFAULT_CHAT_MODEL } from '@/lib/ai/models';
import type { DBMessage } from '@/lib/db/schema';
import type { Attachment, UIMessage } from 'ai';
import type { RoomMeta } from '@/lib/types/project';

export default async function Page(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [params, searchParams] = await Promise.all([
    props.params,
    props.searchParams,
  ]);
  const { id } = params;
  const chat = await getChatById({ id });

  if (!chat) {
    notFound();
  }

  const session = await auth();

  if (!session) {
    redirect('/api/auth/guest');
  }

  if (chat.visibility === 'private') {
    if (!session.user) {
      return notFound();
    }

    if (session.user.id !== chat.userId) {
      return notFound();
    }
  }

  const ownerId = session.user?.id;
  const isOwner = ownerId === chat.userId;

  const rawRoomId =
    typeof searchParams?.roomId === 'string' ? searchParams.roomId : undefined;

  let resolvedRoomId: string | undefined;

  if (isOwner && rawRoomId) {
    resolvedRoomId = rawRoomId;
  } else if (isOwner && ownerId) {
    const roomIdFromDb = await getRoomIdForChat({
      chatId: id,
      userId: ownerId,
    });

    if (roomIdFromDb) {
      resolvedRoomId = roomIdFromDb;
    }
  }

  let roomMeta: RoomMeta | undefined;

  if (isOwner && resolvedRoomId && ownerId) {
    const roomMetaData = await getRoomMeta({
      roomId: resolvedRoomId,
      userId: ownerId,
    });

    if (roomMetaData) {
      roomMeta = roomMetaData;
    }
  }

  const messagesFromDb = await getMessagesByChatId({
    id,
  });

  function convertToUIMessages(messages: Array<DBMessage>): Array<UIMessage> {
    /* FIXME(@ai-sdk-upgrade-v5): The `experimental_attachments` property has been replaced with the parts array. Please manually migrate following https://ai-sdk.dev/docs/migration-guides/migration-guide-5-0#attachments--file-parts */
    return messages.map((message) => ({
      id: message.id,
      parts: message.parts as UIMessage['parts'],
      role: message.role as UIMessage['role'],
      // Note: content will soon be deprecated in @ai-sdk/react
      content: '',
      createdAt: message.createdAt,
      experimental_attachments:
        (message.attachments as Array<Attachment>) ?? [],
    }));
  }

  const cookieStore = await cookies();
  const chatModelFromCookie = cookieStore.get('chat-model');

  if (!chatModelFromCookie) {
    return (
      <>
        <Chat
          id={chat.id}
          initialMessages={convertToUIMessages(messagesFromDb)}
          initialChatModel={DEFAULT_CHAT_MODEL}
          initialVisibilityType={chat.visibility}
          isReadonly={!isOwner}
          session={session}
          autoResume={true}
          roomMeta={roomMeta}
          roomId={resolvedRoomId}
        />
        <DataStreamHandler id={id} />
      </>
    );
  }

  return (
    <>
      <Chat
        id={chat.id}
        initialMessages={convertToUIMessages(messagesFromDb)}
        initialChatModel={chatModelFromCookie.value}
        initialVisibilityType={chat.visibility}
        isReadonly={!isOwner}
        session={session}
        autoResume={true}
        roomMeta={roomMeta}
        roomId={resolvedRoomId}
      />
      <DataStreamHandler id={id} />
    </>
  );
}
