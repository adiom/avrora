// components/home-page.tsx
'use client';

import { useState } from 'react';
import { HomeCards } from '@/components/home-cards';
import { MultimodalInputV2 } from '@/components/multimodal-input-v2';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import type { Session } from 'next-auth';
import type { VisibilityType } from '@/components/visibility-selector';
import type { UIMessage } from '@/lib/types/messages';
import type { Attachment } from '@/lib/types/index';
import type { UseChatHelpers } from '@ai-sdk/react';
import { ChatHistory } from '@/components/chat-history';
import { generateUUID } from '@/lib/utils';
import { formatDistanceToNow } from 'date-fns';
import { ru } from 'date-fns/locale';
import useSWR from 'swr';
import { fetcher } from '@/lib/utils';

type RoomSummary = {
  room: {
    id: string;
    name: string;
    icon: string | null;
    color: string | null;
  };
  itemsCount: number;
};

interface HomePageProps {
  session: Session;
  initialChatModel: string;
  initialVisibilityType: VisibilityType;
  roomMeta?: any;
  roomId?: string;
  recentChats?: Array<{
    id: string;
    title: string;
    createdAt: Date;
    visibility: 'public' | 'private';
    lastMessage?: string;
  }>;
}

export function HomePage({
  session,
  initialChatModel,
  initialVisibilityType,
  roomMeta,
  roomId,
  recentChats = [],
}: HomePageProps) {
  const [input, setInput] = useState<string>('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [hasStartedChat, setHasStartedChat] = useState(false);
  const [showHomeCards, setShowHomeCards] = useState(true);
  const [selectedModelId, setSelectedModelId] = useState(initialChatModel);
  const [chatSessionId] = useState(() => generateUUID());

  const { data: roomsResponse } = useSWR<{ rooms: RoomSummary[] }>(
    '/api/rooms',
    fetcher,
    {
      revalidateOnFocus: false,
    },
  );

  const chat = useChat<UIMessage>({
    transport: new DefaultChatTransport({ api: '/api/chat' }),
    id: chatSessionId,
    onFinish: async ({ messages }) => {
      console.log('Чат завершен на главной странице', messages.length);
    },
  });

  const {
    messages,
    setMessages,
    sendMessage: originalSendMessage,
    status,
    stop,
  } = chat;

  const sendMessage: UseChatHelpers<UIMessage>['sendMessage'] = async (
    message,
    options,
  ) => {
    if (!message) {
      return originalSendMessage(message, options);
    }

    if (!hasStartedChat) {
      setHasStartedChat(true);
    }

    setShowHomeCards(false);

    const requestBody = {
      id: chatSessionId,
      message: {
        id: message.id || generateUUID(),
        createdAt: new Date(),
        role: 'user' as const,
        parts: message.parts,
      },
      selectedChatModel: selectedModelId,
      selectedVisibilityType: initialVisibilityType,
      roomId,
    };

    const mergedOptions = {
      ...options,
      body: requestBody,
    };

    return originalSendMessage(message, mergedOptions);
  };

  // ЕДИНЫЙ UI - поле ввода всегда сверху
  return (
    <div className="h-dvh flex flex-col bg-gradient-to-br from-orange-50 to-rose-50 dark:from-slate-900 dark:to-slate-800">
      {/* Sticky поле ввода - ВСЕГДА */}
      <div className="sticky top-0 z-10 w-full max-w-3xl mx-auto p-4 backdrop-blur-md border-b border-border/30">
        <MultimodalInputV2
          chatId={chatSessionId}
          input={input}
          setInput={setInput}
          status={status}
          stop={stop}
          attachments={attachments}
          setAttachments={setAttachments}
          messages={messages}
          setMessages={setMessages}
          sendMessage={sendMessage}
          selectedVisibilityType={initialVisibilityType}
          roomId={roomId}
          selectedModelId={selectedModelId}
          setSelectedModelId={setSelectedModelId}
          session={session}
          isHomePage={true}
          className="w-110"
        />
      </div>

      {/* Контент - меняется в зависимости от состояния */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className="w-full max-w-3xl mx-auto space-y-4">
          {hasStartedChat ? (
            // Показываем сообщения
            messages.map((message: UIMessage, index: number) => (
              <div
                key={message.id || index}
                className="bg-white/80 backdrop-blur-sm rounded-2xl p-4 shadow-lg border border-orange-200/50 dark:border-slate-600/50"
              >
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-cyan-400 via-teal-400 to-violet-400 flex items-center justify-center text-white text-sm font-semibold">
                    {message.role === 'user' ? 'Я' : 'А'}
                  </div>
                  <div className="flex-1">
                    <div className="text-sm text-muted-foreground mb-1">
                      {message.role === 'user' ? 'Вы' : 'Avrora'}
                    </div>
                    <div className="text-foreground">
                      {message.parts?.map(
                        (
                          part: UIMessage['parts'][number],
                          partIndex: number,
                        ) => (
                          <div key={partIndex}>
                            {part.type === 'text'
                              ? part.text
                              : `[${part.type}]`}
                          </div>
                        ),
                      ) || 'Нет содержимого'}
                    </div>
                  </div>
                </div>
              </div>
            ))
          ) : (
            // Показываем карточки
            <>
              {showHomeCards && (
                <HomeCards
                  recentChats={recentChats.map((chat) => ({
                    id: chat.id,
                    title: chat.title,
                    lastMessage: chat.lastMessage,
                    timestamp: new Date(chat.createdAt).toLocaleDateString('ru-RU', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    }),
                  }))}
                  rooms={roomsResponse?.rooms?.map(({ room, itemsCount }) => ({
                    id: room.id,
                    name: room.name,
                    icon: room.icon ?? undefined,
                    color: room.color ?? undefined,
                    chatCount: itemsCount,
                  }))}
                />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
