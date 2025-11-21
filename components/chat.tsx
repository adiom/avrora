'use client';

import { useChat } from '@ai-sdk/react';
import type { UseChatHelpers } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useSWRConfig } from 'swr';
import { useDataStream } from './data-stream-provider';

import { unstable_serialize } from 'swr/infinite';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useArtifactSelector } from '@/hooks/use-artifact';
import { useAutoResume } from '@/hooks/use-auto-resume';
import { useChatVisibility } from '@/hooks/use-chat-visibility';
import { ChatSDKError } from '@/lib/errors';
import { useRouter } from 'next/navigation';
import { TrashIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Attachment, ChatMessage, AppUsage } from '@/lib/types/index';
import type { Session } from 'next-auth';
import { Artifact } from './artifact';
import { Messages } from './messages';
import { MultimodalInputV2 } from './multimodal-input-v2';
import { getChatHistoryPaginationKey } from './sidebar-history';
import type { VisibilityType } from './visibility-selector';
import { generateUUID } from '@/lib/utils';
import { SuperArtifactModal } from './superartifact-modal';

export default function Chat({
  id,
  initialMessages,
  initialChatModel,
  initialVisibilityType,
  isReadonly,
  autoResume,
  initialLastContext,
  session,
  hideHeader = false,
}: {
  id: string;
  initialMessages: ChatMessage[];
  initialChatModel: string;
  initialVisibilityType: VisibilityType;
  isReadonly: boolean;
  autoResume: boolean;
  initialLastContext?: AppUsage;
  session: Session;
  hideHeader?: boolean;
}) {
  const { visibilityType } = useChatVisibility({
    chatId: id,
    initialVisibilityType,
  });

  const { mutate } = useSWRConfig();
  const { setDataStream } = useDataStream();

  const [input, setInput] = useState<string>('');
  const [_usage, _setUsage] = useState<AppUsage | undefined>(
    initialLastContext,
  );
  const [showCreditCardAlert, setShowCreditCardAlert] = useState(false);
  const [currentModelId, setCurrentModelId] = useState(initialChatModel);
  const currentModelIdRef = useRef(currentModelId);

  useEffect(() => {
    currentModelIdRef.current = currentModelId;
  }, [currentModelId]);

  const chat = useChat({
    transport: new DefaultChatTransport({ api: '/api/chat' }),
    id,
    onFinish: () => {
      mutate(unstable_serialize(getChatHistoryPaginationKey));
    },
    onError: (error) => {
      // Показываем любые ошибки, а не только ChatSDKError
      try {
        if (error instanceof ChatSDKError) {
          // Check if it's a credit card error
          if (
            error.message?.includes('AI Gateway requires a valid credit card')
          ) {
            setShowCreditCardAlert(true);
            return;
          }
        }

        const message = (error as any)?.message || 'Ошибка отправки сообщения';
        console.error('❌ Chat error:', error);
        // TODO: не добавить toast notification
        alert(message);
      } catch (_e) {
        console.error('❌ Unhandled chat error:', error);
      }
    },
  });

  const {
    messages,
    setMessages,
    sendMessage: originalSendMessage,
    status,
    stop,
    regenerate,
  } = chat as UseChatHelpers<ChatMessage>;

  // Обертка для sendMessage с передачей areaId
  const sendMessage: UseChatHelpers<ChatMessage>['sendMessage'] = async (
    message,
    options,
  ) => {
    if (!message) {
      return originalSendMessage(message, options);
    }

    // Формируем полный body запроса (как на главной странице),
    // чтобы API /api/chat корректно парсил и сохранял пользовательское сообщение в БД
    const requestBody = {
      id,
      message: {
        id: message.id || generateUUID(),
        createdAt: new Date(),
        role: 'user' as const,
        parts: message.parts,
      },
      selectedChatModel:
        (options?.body as any)?.selectedChatModel || currentModelIdRef.current,
      selectedVisibilityType: visibilityType,
      // area removed
    };

    const mergedOptions = {
      ...options,
      body: requestBody,
    };

    return originalSendMessage(message, mergedOptions);
  };

  // Устанавливаем initialMessages после инициализации useChat
  useEffect(() => {
    if (initialMessages.length > 0 && messages.length === 0) {
      setMessages(initialMessages);
    }
  }, [initialMessages, messages.length, setMessages]);

  // Собираем кастомные streaming части (data-*, text-delta) из последнего сообщения ассистента
  const lastProcessedRef = useRef<{ id: string; parts: number }>({
    id: '',
    parts: 0,
  });
  useEffect(() => {
    const lastAssistant = [...messages]
      .reverse()
      .find((m) => m.role === 'assistant');
    if (!lastAssistant) {
      return;
    }

    const parts = lastAssistant.parts || [];
    // Пропускаем если уже обработаны те же части
    if (
      lastAssistant.id === lastProcessedRef.current.id &&
      parts.length === lastProcessedRef.current.parts
    ) {
      return;
    }

    const harvested: any[] = [];
    for (const part of parts) {
      if (!part || typeof part !== 'object') {
        continue;
      }

      // Распаковка контейнера { type: 'data', value: [...] }
      if (part.type === 'data' && Array.isArray((part as any).value)) {
        for (const inner of (part as any).value) {
          if (inner?.type) {
            harvested.push(inner);
          }
        }
        continue;
      }

      // Плоские data-* события и delta контент
      if (
        part.type === 'text-delta' ||
        (typeof part.type === 'string' && part.type.startsWith('data-'))
      ) {
        harvested.push(part);
      }
    }

    if (harvested.length) {
      setDataStream((prev) => [...prev, ...harvested]);
    }

    lastProcessedRef.current = { id: lastAssistant.id, parts: parts.length };
  }, [messages, setDataStream]);

  const searchParams = useSearchParams();
  const query = searchParams.get('query');
  const attachmentsParam = searchParams.get('attachments');

  const querySentRef = useRef(false);

  useEffect(() => {
    // Защита от двойной отправки - используем только ref
    if (!query || querySentRef.current || messages.length > 0) {
      return;
    }

    querySentRef.current = true;

    const parts: any[] = [{ type: 'text', text: query }];

    // Добавляем attachments если есть
    if (attachmentsParam) {
      try {
        const parsedAttachments = JSON.parse(
          decodeURIComponent(attachmentsParam),
        );
        const fileParts = parsedAttachments.map((att: any) => ({
          type: 'file',
          url: att.url,
          mediaType: att.contentType,
        }));
        parts.push(...fileParts);
      } catch (e) {
        console.error('Failed to parse attachments:', e);
      }
    }
    sendMessage({
      id: generateUUID(),
      role: 'user',
      parts,
    });

    // Очистка URL
    window.history.replaceState({}, '', `/chat/${id}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, attachmentsParam, id, messages.length]);

  // Голосование отключено: не загружаем голоса
  const votes = undefined;

  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isDeleting, setIsDeleting] = useState(false);
  const isArtifactVisible = useArtifactSelector((state) => state.isVisible);
  const router = useRouter();

  // Состояние для SuperArtifact модалки
  const [superArtifactModal, setSuperArtifactModal] = useState<{
    isOpen: boolean;
    artifact?: {
      id: string;
      type: string;
      title: string;
      content: string;
    };
  }>({ isOpen: false });

  const handleDeleteChat = async () => {
    if (!confirm('Удалить этот чат?')) {
      return;
    }

    setIsDeleting(true);
    try {
      const response = await fetch(`/api/chat?id=${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('Не удалось удалить чат');
      }

      router.push('/');
    } catch (error) {
      console.error('Ошибка при удалении чата:', error);
      setIsDeleting(false);
    }
  };

  const handleKillChat = async () => {
    if (
      !confirm(
        'ПОЛНОСТЬЮ удалить чат из базы данных? Это действие НЕВОЗМОЖНО ОТМЕНИТЬ!',
      )
    ) {
      return;
    }

    setIsDeleting(true);
    try {
      const response = await fetch(`/api/chat?id=${id}&kill=true`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('Не удалось удалить чат');
      }

      router.push('/');
    } catch (error) {
      console.error('Ошибка при удалении чата:', error);
      setIsDeleting(false);
    }
  };

  useAutoResume({
    autoResume,
    initialMessages,
    resumeStream: async () => {
      // Временная реализация для совместимости с v5
    },
    setMessages,
    chatId: id,
  });

  // Обработчики событий для SuperArtifact
  useEffect(() => {
    const handleOpenSuperArtifactModal = (event: CustomEvent) => {
      setSuperArtifactModal({
        isOpen: true,
        artifact: event.detail,
      });
    };

    const handleSuperArtifactStatus = (_event: CustomEvent) => {};

    const handleSuperArtifactError = (event: CustomEvent) => {
      console.error('SuperArtifact error:', event.detail);
      alert(`Ошибка SuperArtifact: ${event.detail}`);
    };

    // Регистрируем обработчики
    window.addEventListener(
      'openSuperArtifactModal',
      handleOpenSuperArtifactModal as EventListener,
    );
    window.addEventListener(
      'superArtifactStatus',
      handleSuperArtifactStatus as EventListener,
    );
    window.addEventListener(
      'superArtifactError',
      handleSuperArtifactError as EventListener,
    );

    // Удален тестовый автозапуск модалки; теперь модалка открывается только по реальным событиям тулзы

    // Очистка при размонтировании
    return () => {
      window.removeEventListener(
        'openSuperArtifactModal',
        handleOpenSuperArtifactModal as EventListener,
      );
      window.removeEventListener(
        'superArtifactStatus',
        handleSuperArtifactStatus as EventListener,
      );
      window.removeEventListener(
        'superArtifactError',
        handleSuperArtifactError as EventListener,
      );
    };
  }, []);

  return (
    <>
      <div className="flex h-dvh min-w-0 flex-col">
        {!isReadonly && (
          <div className="sticky bg-transparent top-0 z-20 mx-auto w-full max-w-4xl border-b border-border/30 backdrop-blur-md px-2 py-3 md:px-4">
            <div className="flex items-center justify-between mb-2">
              <div className="flex-1" />
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleDeleteChat}
                  disabled={isDeleting}
                  className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950"
                >
                  <TrashIcon className="h-4 w-4 mr-2" />
                  {isDeleting ? 'Удаление...' : 'Скрыть'}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleKillChat}
                  disabled={isDeleting}
                  className="text-red-700 hover:text-red-900 hover:bg-red-100 dark:hover:bg-red-900 font-bold"
                >
                  <TrashIcon className="h-4 w-4 mr-2" />
                  {isDeleting ? 'Удаление...' : 'Kill'}
                </Button>
              </div>
            </div>
            <MultimodalInputV2
              attachments={attachments}
              chatId={id}
              input={input}
              messages={messages}
              selectedVisibilityType={visibilityType}
              sendMessage={sendMessage}
              setAttachments={setAttachments}
              setInput={setInput}
              setMessages={setMessages}
              status={status}
              stop={stop}
              selectedModelId={currentModelId}
              setSelectedModelId={(modelId: string) => {
                setCurrentModelId(modelId);
              }}
              session={session}
            />
          </div>
        )}

        <div className="flex-1 overflow-y-auto">
          <Messages
            chatId={id}
            isArtifactVisible={isArtifactVisible}
            isReadonly={isReadonly}
            messages={messages}
            setMessages={setMessages}
            status={status}
            selectedModelId={currentModelId}
            regenerate={regenerate}
            // votes отключены
            votes={votes}
          />
        </div>
      </div>

      <Artifact
        attachments={attachments}
        chatId={id}
        input={input}
        isReadonly={isReadonly}
        messages={messages}
        regenerate={regenerate}
        selectedVisibilityType={visibilityType}
        sendMessage={sendMessage}
        setAttachments={setAttachments}
        setInput={setInput}
        setMessages={setMessages}
        status={status}
        stop={stop}
        // votes отключены
        votes={votes}
        handleSubmit={undefined}
      />

      <AlertDialog
        onOpenChange={setShowCreditCardAlert}
        open={showCreditCardAlert}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Activate AI Gateway</AlertDialogTitle>
            <AlertDialogDescription>
              This application requires{' '}
              {process.env.NODE_ENV === 'production' ? 'the owner' : 'you'} to
              activate Vercel AI Gateway.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                window.open(
                  'https://vercel.com/d?to=%2F%5Bteam%5D%2F%7E%2Fai%3Fmodal%3Dadd-credit-card',
                  '_blank',
                );
                window.location.href = '/';
              }}
            >
              Activate
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <SuperArtifactModal
        isOpen={superArtifactModal.isOpen}
        onClose={() => setSuperArtifactModal({ isOpen: false })}
        artifact={superArtifactModal.artifact}
      />
    </>
  );
}
