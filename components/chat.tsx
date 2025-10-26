'use client';

import { useChat } from '@ai-sdk/react';
import type { UseChatHelpers } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useSWRConfig } from 'swr';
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
import type { Attachment, ChatMessage, AppUsage } from '@/lib/types/index';
import type { Session } from 'next-auth';
import type { RoomMeta } from '@/lib/types/room';
import { Artifact } from './artifact';
import { Messages } from './messages';
import { MultimodalInputV2 } from './multimodal-input-v2';
import { getChatHistoryPaginationKey } from './sidebar-history';
import { toast } from './toast';
import type { VisibilityType } from './visibility-selector';
import { generateUUID } from '@/lib/utils';

export default function Chat({
  id,
  initialMessages,
  initialChatModel,
  initialVisibilityType,
  isReadonly,
  autoResume,
  initialLastContext,
  session,
  roomMeta,
  roomId,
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
  roomMeta?: RoomMeta | null;
  roomId?: string;
  hideHeader?: boolean;
}) {
  const { visibilityType } = useChatVisibility({
    chatId: id,
    initialVisibilityType,
  });

  const { mutate } = useSWRConfig();

  const [input, setInput] = useState<string>('');
  const [usage, setUsage] = useState<AppUsage | undefined>(initialLastContext);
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
        toast({ type: 'error', description: message });
      } catch (e) {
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

  // Обертка для sendMessage с передачей roomId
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
      roomId,
    };

    console.log('📤 Chat sendMessage payload:', requestBody);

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

  const searchParams = useSearchParams();
  const query = searchParams.get('query');

  const [hasAppendedQuery, setHasAppendedQuery] = useState(false);

  useEffect(() => {
    if (query && !hasAppendedQuery) {
      sendMessage({
        id: crypto.randomUUID(),
        role: 'user',
        parts: [{ type: 'text', text: query }],
      });

      setHasAppendedQuery(true);
      window.history.replaceState({}, '', `/chat/${id}`);
    }
  }, [query, sendMessage, hasAppendedQuery, id]);

  // Голосование отключено: не загружаем голоса
  const votes = undefined;

  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const isArtifactVisible = useArtifactSelector((state) => state.isVisible);

  useAutoResume({
    autoResume,
    initialMessages,
    resumeStream: async () => {
      // Временная реализация для совместимости с v5
    },
    setMessages,
    chatId: id,
  });

  return (
    <>
      <div className="flex h-dvh min-w-0 flex-col ">
        {!isReadonly && (
          <div className="sticky bg-transparent top-0 z-20 mx-auto w-full max-w-4xl border-b border-border/30 backdrop-blur-md px-2 py-3 md:px-4">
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
              roomId={roomId}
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
    </>
  );
}
