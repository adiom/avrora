
'use client';

import type { UseChatHelpers } from '@ai-sdk/react';
import { motion } from 'framer-motion';
import { useState } from 'react';
import type { Vote } from '@/lib/db/schema';
import type { ChatMessage } from '@/lib/types';
import { cn } from '@/lib/utils';
import { useDataStream } from './data-stream-provider';
import { MessageActions } from './message-actions';
import { MessageEditor } from './message-editor';
import { PreviewAttachment } from './preview-attachment';

export function MessageContainer({
  chatId,
  message,
  vote,
  setMessages,
  regenerate,
  isReadonly,
  children,
}: {
  chatId: string;
  message: ChatMessage;
  vote: Vote | undefined;
  setMessages: UseChatHelpers<ChatMessage>['setMessages'];
  regenerate: UseChatHelpers<ChatMessage>['regenerate'];
  isReadonly: boolean;
  children: React.ReactNode;
}) {
  const [mode, setMode] = useState<'view' | 'edit'>('view');

  const attachmentsFromMessage = (message.parts ?? []).filter(
    (part: any) => part.type === 'file',
  ) as Array<any>;

  useDataStream();

  return (
    <motion.div
      animate={{ opacity: 1 }}
      className="group/message w-full"
      data-role={message.role}
      data-testid={`message-${message.role}`}
      initial={{ opacity: 0 }}
    >
      <div
        className={cn('flex w-full items-start gap-3 md:gap-4', {
          'justify-end': message.role === 'user' && mode !== 'edit',
          'justify-start': message.role === 'assistant',
        })}
      >
        {children}
        {!isReadonly && (
          <MessageActions
            chatId={chatId}
            isLoading={false}
            key={`action-${message.id}`}
            message={message}
            setMode={setMode}
            vote={vote}
          />
        )}
      </div>
    </motion.div>
  );
}
