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

  // Диагностика доступа и видимости чата
  console.log(
    '🏠 [chat/page.tsx] chatId:',
    chat.id,
    'visibility:',
    chat.visibility,
  );
  console.log('🏠 [chat/page.tsx] session user:', session.user?.id);

  if (chat.visibility === 'private') {
    if (!session.user) {
      console.warn('[chat/page] private chat, no session user → 403');
      redirect('/403');
    }

    if (session.user.id !== chat.userId) {
      console.warn('🚫 [chat/page.tsx] private chat, not owner → 403', {
        chatUserId: chat.userId,
        sessionUserId: session.user.id,
      });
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

  console.log(
    '📊 [chat/page.tsx] messagesFromDb count:',
    messagesFromDb.length,
  );
  console.log(
    '📋 [chat/page.tsx] messagesFromDb sample:',
    messagesFromDb.slice(0, 2),
  );

  function convertToUIMessages(messages: Array<DBMessage>): Array<UIMessage> {
    console.log(
      '🔄 [chat/page.tsx:convertToUIMessages] Начало конвертации, сообщений:',
      messages.length,
    );

    const result = messages.map((message, index) => {
      console.log(`🔄 [convertToUIMessages] Сообщение ${index}:`, {
        id: message.id,
        role: message.role,
        hasParts: !!(message as any).parts,
        partsLength: Array.isArray((message as any).parts)
          ? (message as any).parts.length
          : 0,
        content: (message as any).content,
        text: (message as any).text,
      });

      // Fallback для старых рядов без parts
      const rawParts = (message as any).parts;
      let parts = Array.isArray(rawParts) ? rawParts : undefined;
      if (!parts || parts.length === 0) {
        const legacyText =
          (message as any).content ?? (message as any).text ?? '';
        if (legacyText && typeof legacyText === 'string') {
          parts = [{ type: 'text', text: legacyText } as any];
          console.log(
            `🔄 [convertToUIMessages] Создан legacy part для сообщения ${index}:`,
            parts,
          );
        } else {
          parts = [] as any[];
          console.log(
            `⚠️ [convertToUIMessages] Пустые parts для сообщения ${index}`,
          );
        }
      }

      // Создаем v4 сообщение для конвертации
      // В AI SDK v5 вложения представлены как части сообщения с типом 'file'
      const v4Message = {
        id: message.id,
        role: message.role,
        parts,
        createdAt: message.createdAt,
        // В AI SDK v5 вложения представлены как части сообщения с типом 'file'
        experimental_attachments: parts
          .filter((part: any) => part.type === 'file')
          .map((part: any) => ({
            url: part.url,
            name: part.name,
            contentType: part.mediaType,
          })),
      } as any;

      // Конвертируем в v5
      const ui = convertV4MessageToV5(v4Message, index);
      console.log(`✅ [convertToUIMessages] Результат конвертации ${index}:`, {
        id: ui.id,
        role: ui.role,
        partsCount: ui.parts?.length || 0,
        parts: ui.parts,
      });
      return ui as UIMessage;
    });

    console.log(
      '✅ [convertToUIMessages] Конвертация завершена, результат:',
      result.length,
    );
    return result;
  }

  const cookieStore = await cookies();
  const chatModelFromCookie = cookieStore.get('chat-model');

  const convertedMessages = convertToUIMessages(messagesFromDb);
  console.log('📤 [chat/page.tsx] Передаем в Chat компонент:', {
    chatId: chat.id,
    messagesCount: convertedMessages.length,
    messages: convertedMessages.slice(0, 2),
  });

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
