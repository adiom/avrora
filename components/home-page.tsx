'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { HomeCards } from '@/components/home-cards';
import { ChatHistory } from '@/components/chat-history';
import { MultimodalInputV2 } from '@/components/multimodal-input-v2';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import type { Session } from 'next-auth';
import type { VisibilityType } from '@/components/visibility-selector';
import type { UIMessage } from '@/lib/types/messages';
import type { Attachment } from '@/lib/types/index';
import { getRecentChatsForUser } from '@/lib/db/queries';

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

  const chat = useChat({
    transport: new DefaultChatTransport({ api: '/api/chat' }),
    id: 'home-chat',
    onFinish: () => {
      // Chat finished
    },
  });

  const {
    messages,
    setMessages,
    sendMessage: originalSendMessage,
    status,
    stop,
  } = chat as any;

  // Обертка для sendMessage
  const sendMessage = (message: UIMessage) => {
    if (!hasStartedChat) {
      setHasStartedChat(true);
    }

    // Скрываем HomeCards при отправке
    setShowHomeCards(false);

    if (roomId) {
      originalSendMessage(message, { body: { roomId } });
    } else {
      originalSendMessage(message);
    }
  };

  const handleSubmit = (message: any) => {
    const text = message.text || '';

    const uiMessage: UIMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      parts: [
        { type: 'text', text },
        ...attachments.map((attachment) => ({
          type: 'file' as const,
          url: attachment.url,
          mediaType: attachment.contentType,
        })),
      ],
    };

    sendMessage(uiMessage);
    setInput('');
    setAttachments([]);
  };

  // Если чат начался, показываем сообщения в парящих блоках
  if (hasStartedChat) {
    return (
      <div className="h-dvh flex flex-col bg-gradient-to-br from-orange-50 to-rose-50 dark:from-slate-900 dark:to-slate-800">
        {/* Sticky поле ввода */}
        <motion.div
          layoutId="main-input"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.8 }}
          className="sticky top-0 z-10 w-full max-w-3xl mx-auto p-4 bg-background/80 backdrop-blur-md border-b border-border/30"
        >
          <MultimodalInputV2
            chatId="home-chat"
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
            className="scale-110 shadow-2xl"
          />
        </motion.div>

        {/* Парящие сообщения */}
        <div className="flex-1 overflow-y-auto p-4">
          <div className="w-full max-w-3xl mx-auto space-y-4">
            {messages.map((message, index) => (
              <motion.div
                key={message.id || index}
                initial={{ opacity: 0, y: 20, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ delay: index * 0.1, duration: 0.5 }}
                className="bg-white/80 backdrop-blur-sm rounded-2xl p-4 shadow-lg border border-orange-200/50 dark:border-slate-600/50 hover:shadow-xl hover:shadow-orange-200/20 dark:hover:shadow-slate-600/20 transition-all duration-300"
              >
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-cyan-400 via-teal-400 to-violet-400 flex items-center justify-center text-white text-sm font-semibold">
                    {message.role === 'user' ? 'Я' : 'А'}
                  </div>
                  <div className="flex-1">
                    <div className="text-sm text-muted-foreground mb-1">
                      {message.role === 'user' ? 'Вы' : 'Аврора'}
                    </div>
                    <div className="text-foreground">
                      {message.parts?.map((part, partIndex) => (
                        <div key={partIndex}>
                          {part.type === 'text' ? part.text : `[${part.type}]`}
                        </div>
                      )) || message.content}
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Главная страница с полем ввода наверху
  return (
    <div className="h-dvh flex flex-col bg-gradient-to-br from-orange-50 to-rose-50 dark:from-slate-900 dark:to-slate-800">
      {/* Sticky поле ввода */}
      <motion.div
        layoutId="main-input"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.8 }}
        className="sticky top-0 z-10 w-full max-w-3xl mx-auto p-4 bg-background/80 backdrop-blur-md border-b border-border/30"
      >
        <MultimodalInputV2
          chatId="home-chat"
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
          className="scale-110 shadow-2xl"
        />
      </motion.div>

      {/* Прокручиваемые карточки */}
      <div className="flex-1 overflow-y-auto">
        <div className="p-4 space-y-8">
          {/* История чатов - показываем всегда первые 5 блоков */}
          {recentChats.length > 0 && (
            <ChatHistory chats={recentChats} limit={5} />
          )}

          {/* Остальные карточки HomeCards */}
          <AnimatePresence>
            {showHomeCards && (
              <motion.div
                initial={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20, scale: 0.95 }}
                transition={{ duration: 0.3 }}
              >
                <HomeCards />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
