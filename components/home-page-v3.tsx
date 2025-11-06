// components/home-page-v3.tsx
'use client';

import { useState } from 'react';
import { HomeCards } from '@/components/home-cards';
import { MultimodalInputV3 } from '@/components/multimodal-input-v3';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import type { Session } from 'next-auth';
import type { VisibilityType } from '@/components/visibility-selector';
import type { UIMessage } from '@/lib/types/messages';
import type { Attachment } from 'ai';
import type { UseChatHelpers } from '@ai-sdk/react';
import type { LanguageModelKey } from '@/lib/ai/models';
import { generateUUID } from '@/lib/utils';
import useSWR from 'swr';
import { fetcher } from '@/lib/utils';
import { safeLog } from '@/lib/utils/safe-logger';
import { useRouter } from 'next/navigation';

type AreaSummary = {
  area: {
    id: string;
    name: string;
    icon: string | null;
    color: string | null;
  };
  itemsCount: number;
};

interface HomePageV3Props {
  session: Session;
  initialChatModel: LanguageModelKey;
  initialVisibilityType: VisibilityType;
  areaMeta?: any;
  areaId?: string;
  recentChats?: Array<{
    id: string;
    title: string;
    createdAt: Date;
    visibility: 'public' | 'private';
    lastMessage?: string;
  }>;
}

export function HomePageV3({
  session,
  initialChatModel,
  initialVisibilityType,
  areaMeta,
  areaId,
  recentChats = [],
}: HomePageV3Props) {
  const router = useRouter();
  const [input, setInput] = useState<string>('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [hasStartedChat, setHasStartedChat] = useState(false);
  const [showHomeCards, setShowHomeCards] = useState(true);
  const [selectedModelId, setSelectedModelId] =
    useState<LanguageModelKey>(initialChatModel);
  const [chatSessionId] = useState(() => generateUUID());

  const { data: areasResponse } = useSWR<{ areas: AreaSummary[] }>(
    '/api/areas',
    fetcher,
    {
      revalidateOnFocus: false,
    },
  );

  const {
    messages,
    handleSubmit: originalHandleSubmit,
    isLoading,
    stop,
    append,
    sendMessage,
  } = useChat<UIMessage>({
    transport: new DefaultChatTransport({ api: '/api/v1/chat' }),
    id: chatSessionId,
    onFinish: async (message) => {
      safeLog.debug('[HomePageV3] сообщение завершено', { role: message.role });
      // После получения первого ответа от AI переходим на страницу чата
      if (message.role === 'assistant' && messages.length <= 2) {
        router.push(`/chat/${chatSessionId}`);
      }
    },
  });

  // Обработчик отправки сообщения
  const handleSubmit = (
    event?: { preventDefault?: () => void },
    options?: {
      experimental_attachments?: Attachment[];
    },
  ) => {
    event?.preventDefault?.();

    if (!input.trim() && (!options?.experimental_attachments?.length)) {
      return;
    }

    if (!hasStartedChat) {
      setHasStartedChat(true);
    }

    setShowHomeCards(false);

    safeLog.debug('[HomePageV3] отправка сообщения', {
      model: selectedModelId,
      attachmentsCount: options?.experimental_attachments?.length || 0,
    });

    // Формируем parts для API
    const parts: any[] = [];

    // Добавляем текст если есть
    if (input.trim()) {
      parts.push({
        type: 'text',
        text: input.trim(),
      });
    }

    // Добавляем файлы если есть
    if (options?.experimental_attachments?.length) {
      for (const attachment of options.experimental_attachments) {
        parts.push({
          type: 'file',
          url: attachment.url,
          mediaType: attachment.contentType || 'application/octet-stream',
        });
      }
    }

    // Создаём сообщение в формате v2
    const messageId = generateUUID();
    const message: UIMessage = {
      id: messageId,
      role: 'user',
      content: input,
      parts,
      attachments: options?.experimental_attachments?.map(att => ({
        url: att.url,
        name: att.name || 'file',
        contentType: att.contentType || 'application/octet-stream',
      })),
      createdAt: new Date(),
    };

    // Используем sendMessage для отправки сообщения
    if (sendMessage) {
      sendMessage(
        {
          id: messageId,
          role: 'user',
          content: input,
          parts,
        },
        {
          body: {
            id: chatSessionId,
            message: {
              id: messageId,
              role: 'user',
              parts,
              createdAt: new Date(),
            },
            selectedChatModel: selectedModelId,
            selectedVisibilityType: initialVisibilityType,
            // Убрали areaId - больше не используем Area
          },
        },
      );
    } else if (originalHandleSubmit) {
      // Fallback к handleSubmit если sendMessage недоступен
      originalHandleSubmit(event, {
        experimental_attachments: options?.experimental_attachments,
      });
    }

    // Очищаем input после отправки
    setInput('');
  };

  // Обработчик смены модели
  const handleModelSwitch = (newModelId: LanguageModelKey) => {
    safeLog.info('[HomePageV3] смена модели', {
      from: selectedModelId,
      to: newModelId,
    });
    setSelectedModelId(newModelId);
  };

  return (
    <div className="h-dvh flex flex-col bg-gradient-to-br from-orange-50 to-rose-50 dark:from-slate-900 dark:to-slate-800">
      {/* Sticky поле ввода - ВСЕГДА */}
      <div className="sticky top-0 z-10 w-full max-w-3xl mx-auto p-4 backdrop-blur-md border-b border-border/30">
        <MultimodalInputV3
          input={input}
          setInput={setInput}
          isLoading={isLoading}
          stop={stop}
          handleSubmit={handleSubmit}
          attachments={attachments}
          setAttachments={setAttachments}
          modelId={selectedModelId}
          onModelSwitch={handleModelSwitch}
          placeholder="Введите сообщение или команду..."
          className="w-full"
        />
      </div>

      {/* Контент - меняется в зависимости от состояния */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className="w-full max-w-3xl mx-auto space-y-4">
          {/* Debug Info */}
          {hasStartedChat && messages.length === 0 && (
            <div className="text-center text-muted-foreground py-4">
              <p className="text-sm">Ожидание ответа...</p>
              {isLoading && <p className="text-xs">Загрузка...</p>}
            </div>
          )}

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
                        (part: UIMessage['parts'][number], partIndex: number) => (
                          <div key={partIndex}>
                            {part.type === 'text' ? part.text : `[${part.type}]`}
                          </div>
                        ),
                      ) || message.content || 'Нет содержимого'}
                    </div>

                    {/* Показываем вложения если есть */}
                    {message.attachments &&
                     message.attachments.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-muted-foreground/20">
                        <div className="text-xs text-muted-foreground mb-2">
                          Вложения ({message.attachments.length}):
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {message.attachments.map((attachment, idx) => (
                            <div
                              key={idx}
                              className="flex items-center gap-2 bg-muted/50 rounded-lg px-3 py-2"
                            >
                              <span className="text-sm">📎</span>
                              <span className="text-xs text-muted-foreground">
                                {attachment.name || `файл ${idx + 1}`}
                              </span>
                              {attachment.contentType && (
                                <span className="text-xs text-muted-foreground/70">
                                  ({attachment.contentType.split('/')[0]})
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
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
                    timestamp: new Date(chat.createdAt).toLocaleDateString(
                      'ru-RU',
                      {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      },
                    ),
                  }))}
                  areas={areasResponse?.areas?.map(({ area, itemsCount }) => ({
                    id: area.id,
                    name: area.name,
                    icon: area.icon ?? undefined,
                    color: area.color ?? undefined,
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
