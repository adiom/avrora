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
// import type { Attachment } from 'ai';
import type { UIMessage } from '@/lib/types/messages';
import { convertV4MessageToV5 } from '@/lib/convert-messages';
import type { RoomMeta } from '@/lib/types/room';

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
      redirect('/403');
    }

    if (session.user.id !== chat.userId) {
      redirect('/403');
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
    return messages.map((message, index) => {
      // Fallback для старых рядов без parts
      const rawParts = (message as any).parts;
      let parts = Array.isArray(rawParts) ? rawParts : undefined;

      if (!parts || parts.length === 0) {
        const legacyText =
          (message as any).content ?? (message as any).text ?? '';
        parts = legacyText ? [{ type: 'text', text: legacyText }] : [];
      }

      // Создаем v4 сообщение для конвертации
      /* FIXME(@ai-sdk-upgrade-v5): The `experimental_attachments` property has been replaced with the parts array. Please manually migrate following https://ai-sdk.dev/docs/migration-guides/migration-guide-5-0#attachments--file-parts */
      const v4Message = {
        id: message.id,
        role: message.role,
        parts,
        createdAt: message.createdAt,
        experimental_attachments: parts
          .filter((part: any) => part.type === 'file')
          .map((part: any) => ({
            url: part.url,
            name: part.name,
            contentType: part.mediaType,
          })),
      } as any;

      return convertV4MessageToV5(v4Message, index) as UIMessage;
    });
  }

  const cookieStore = await cookies();
  const chatModelFromCookie = cookieStore.get('chat-model');

  const convertedMessages = convertToUIMessages(messagesFromDb);

  if (!chatModelFromCookie) {
    return (
      <>
        <Chat
          id={chat.id}
          initialMessages={convertedMessages}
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
        initialMessages={convertedMessages}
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
