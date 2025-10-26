'use client';
import type { UseChatHelpers } from '@ai-sdk/react';
import equal from 'fast-deep-equal';
import { motion } from 'framer-motion';
import { memo, useState } from 'react';
import { cn } from '@/lib/utils';
import { useDataStream } from './data-stream-provider';
import { SparklesIcon } from './icons';
import { MessageActions } from './message-actions';
import { MessageEditor } from './message-editor';
import { AvroraMessage } from './AvroraMessage';
import useSWR from 'swr';
import type { Vote, MessageAnalytics } from '@/lib/db/schema';
import type { ChatMessage } from '@/lib/types';

const PurePreviewMessage = ({
  chatId,
  message,
  vote,
  isLoading,
  setMessages,
  regenerate,
  isReadonly,
  requiresScrollPadding,
}: {
  chatId: string;
  message: ChatMessage;
  vote: Vote | undefined;
  isLoading: boolean;
  setMessages: UseChatHelpers<ChatMessage>['setMessages'];
  regenerate: UseChatHelpers<ChatMessage>['regenerate'];
  isReadonly: boolean;
  requiresScrollPadding: boolean;
}) => {
  const [mode, setMode] = useState<'view' | 'edit'>('view');

  // Загружаем аналитику для ассистента
  const { data: analytics } = useSWR<MessageAnalytics>(
    message.role === 'assistant' && !isLoading
      ? `/api/analytics/message/${message.id}`
      : null,
    (url) => fetch(url).then((r) => (r.ok ? r.json() : null)),
  );

  useDataStream();

  // Режим редактирования
  if (mode === 'edit') {
    return (
      <motion.div
        animate={{ opacity: 1 }}
        className="group/message w-full"
        initial={{ opacity: 0 }}
      >
        <div className="flex w-full flex-row items-start gap-3">
          <div className="size-9" />
          <div className="min-w-0 flex-1">
            <MessageEditor
              key={message.id}
              message={message}
              regenerate={regenerate}
              setMessages={setMessages}
              setMode={setMode}
            />
          </div>
        </div>
      </motion.div>
    );
  }

  // Обычный режим просмотра
  return (
    <motion.div
      animate={{ opacity: 1 }}
      className={cn('group/message w-full', {
        'min-h-96': message.role === 'assistant' && requiresScrollPadding,
      })}
      data-role={message.role}
      data-testid={`message-${message.role}`}
      initial={{ opacity: 0 }}
    >
      <AvroraMessage
        role={message.role as 'user' | 'assistant'}
        parts={message.parts}
        timestamp={message.createdAt}
        analytics={message.role === 'assistant' ? analytics : undefined}
        variant="flat"
        showAvatar={true}
        isLoading={isLoading}
        isReadonly={isReadonly}
        extraContent={
          !isReadonly ? (
            <MessageActions
              chatId={chatId}
              isLoading={isLoading}
              key={`action-${message.id}`}
              message={message}
              setMode={setMode}
              vote={vote}
            />
          ) : null
        }
      />
    </motion.div>
  );
};

export const PreviewMessage = memo(
  PurePreviewMessage,
  (prevProps, nextProps) => {
    if (prevProps.isLoading !== nextProps.isLoading) {
      return false;
    }
    if (prevProps.message.id !== nextProps.message.id) {
      return false;
    }
    if (prevProps.requiresScrollPadding !== nextProps.requiresScrollPadding) {
      return false;
    }
    if (!equal(prevProps.message.parts, nextProps.message.parts)) {
      return false;
    }
    if (!equal(prevProps.vote, nextProps.vote)) {
      return false;
    }

    return false;
  },
);

export const ThinkingMessage = () => {
  const role = 'assistant';

  return (
    <motion.div
      animate={{ opacity: 1 }}
      className="group/message w-full"
      data-role={role}
      data-testid="message-assistant-loading"
      exit={{ opacity: 0, transition: { duration: 0.5 } }}
      initial={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <div className="flex items-start justify-start gap-2 md:gap-3">
        <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-cyan-400 via-teal-400 to-violet-400 shadow-md ring-1 ring-cyan-400/30">
          <SparklesIcon size={16} className="text-white" />
        </div>

        <div className="flex w-full flex-col gap-2">
          <div className="bg-white/60 backdrop-blur-sm dark:bg-slate-800/60 rounded-2xl px-3 py-2 shadow-md border border-orange-200/50 dark:border-slate-600/50">
            <div className="flex items-center gap-2 text-muted-foreground text-sm">
              <div className="flex space-x-1">
                <div className="h-2 w-2 bg-gradient-to-r from-cyan-400 to-teal-400 rounded-full animate-bounce [animation-delay:-0.3s]" />
                <div className="h-2 w-2 bg-gradient-to-r from-teal-400 to-violet-400 rounded-full animate-bounce [animation-delay:-0.15s]" />
                <div className="h-2 w-2 bg-gradient-to-r from-violet-400 to-pink-400 rounded-full animate-bounce" />
              </div>
              <span>Думаю...</span>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
