import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';

import { auth } from '@/app/(auth)/auth';
import Chat from '@/components/chat';
import {
  getChatById,
  getMessagesByChatIdPaginated,
  // getAreaIdForChat, // DISABLED: Area removed
  // getAreaMeta, // DISABLED: Area removed
} from '@/lib/db/queries';
import DataStreamHandler from '@/components/data-stream-handler';
import { DEFAULT_CHAT_MODEL } from '@/lib/ai/models';
import type { DBMessage } from '@/lib/db/schema';
// import type { Attachment } from 'ai';
import type { UIMessage } from '@/lib/types/messages';
import { convertV4MessageToV5 } from '@/lib/convert-messages';
import type { AreaMeta } from '@/lib/types/area';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUUID(value: string) {
  return UUID_REGEX.test(value);
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;

  if (!isValidUUID(id)) {
    notFound();
  }

  const session = await auth();

  if (!session) {
    redirect('/api/auth/guest');
  }

  let chat = await getChatById({ id });

  // Если чат не существует, проверяем, есть ли query параметр
  // Если есть - значит это новый чат с главной страницы
  const resolvedSearchParams = await searchParams;
  const queryParam = resolvedSearchParams?.query;

  if (!chat && queryParam) {
    // Новый чат будет создан автоматически через API при первом сообщении
    // Создаем временный объект для рендера страницы
    chat = {
      id,
      createdAt: new Date(),
      userId: session.user.id,
      title: 'Новый чат',
      visibility: 'private',
      hidden: false,
      isAvroraReflection: false,
    } as any;
  } else if (!chat) {
    notFound();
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

  const areaIdParam = resolvedSearchParams?.areaId;
  const rawAreaId = Array.isArray(areaIdParam) ? areaIdParam[0] : areaIdParam;

  let resolvedAreaId: string | undefined;

  // DISABLED: Area removed
  /*
  if (isOwner && rawAreaId) {
    resolvedAreaId = rawAreaId;
  } else if (isOwner && ownerId) {
    const areaIdFromDb = await getAreaIdForChat({
      chatId: id,
      userId: ownerId,
    });

    if (areaIdFromDb) {
      resolvedAreaId = areaIdFromDb;
    }
  }

  let areaMeta: AreaMeta | undefined;

  if (isOwner && resolvedAreaId && ownerId) {
    const areaMetaData = await getAreaMeta({
      areaId: resolvedAreaId,
      userId: ownerId,
    });

    if (areaMetaData) {
      areaMeta = areaMetaData;
    }
  }
  */
  const areaMeta = undefined; // DISABLED: Area removed

  // Загружаем только последние 50 сообщений для бесконечного скролла
  const messagesFromDb = await getMessagesByChatIdPaginated({
    id,
    limit: 10,
  });

  function convertToUIMessages(messages: DBMessage[]): UIMessage[] {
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
      const v4Message = {
        id: message.id,
        role: message.role,
        parts,
        createdAt: message.createdAt,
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
          areaMeta={areaMeta}
          areaId={resolvedAreaId}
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
        areaMeta={areaMeta}
        areaId={resolvedAreaId}
      />
      <DataStreamHandler id={id} />
    </>
  );
}
