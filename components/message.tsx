'use client';
import type { UseChatHelpers } from '@ai-sdk/react';
import equal from 'fast-deep-equal';
import { motion } from 'framer-motion';
import { memo, useState } from 'react';
import type { Vote } from '@/lib/db/schema';
import type { ChatMessage } from '@/lib/types';
import { cn, sanitizeText } from '@/lib/utils';
import { useDataStream } from './data-stream-provider';
import { DocumentToolResult } from './document';
import { DocumentPreview } from './document-preview';
import { MessageContent } from './ai-elements/message';
import { Response } from './ai-elements/response';
import {
  Tool,
  ToolContent,
  ToolHeader,
  ToolInput,
  ToolOutput,
} from './ai-elements/tool';
import { SparklesIcon } from './icons';
import { MessageActions } from './message-actions';
import { MessageAnalytics } from './message-analytics';
import { MessageEditor } from './message-editor';
import { MessageReasoning } from './message-reasoning';
import { PreviewAttachment } from './preview-attachment';
import { Weather } from './weather';
import { MemorySaveResult, MemorySearchResult } from './memory-tool-results';
import { GenerateSuggestions } from './avrora/generate-suggestions';

import { ToolWithCode } from './ai-elements/tool-with-code';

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
        {message.role === 'assistant' && (
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-cyan-400 via-teal-400 to-violet-400 shadow-lg ring-2 ring-cyan-400/30 hover:shadow-xl hover:shadow-cyan-400/20 transition-all duration-300">
            <SparklesIcon size={18} className="text-white" />
          </div>
        )}

        <div
          className={cn('flex flex-col', {
            'gap-3 md:gap-4': message.parts?.some(
              (p) => p.type === 'text' && p.text?.trim(),
            ),
            'min-h-96': message.role === 'assistant' && requiresScrollPadding,
            'w-full':
              (message.role === 'assistant' &&
                message.parts?.some(
                  (p) => p.type === 'text' && p.text?.trim(),
                )) ||
              mode === 'edit',
            'max-w-[calc(100%-3rem)] sm:max-w-[min(fit-content,85%)]':
              message.role === 'user' && mode !== 'edit',
          })}
        >
          {attachmentsFromMessage.length > 0 && (
            <div
              className="flex flex-row justify-end gap-2 mb-2"
              data-testid={'message-attachments'}
            >
              {attachmentsFromMessage.map((attachment, index) => (
                <PreviewAttachment
                  attachment={{
                    name: attachment.filename ?? 'file',
                    contentType: attachment.mediaType,
                    url: attachment.url,
                  }}
                  key={`attachment-${message.id}-${index}`}
                />
              ))}
            </div>
          )}

          {message.parts?.map((part: any, index: number) => {
            const partAny = part as any;
            const { type } = partAny;
            const key = `message-${message.id}-part-${index}`;

            if (type === 'reasoning' && partAny.text?.trim().length > 0) {
              return (
                <MessageReasoning
                  isLoading={isLoading}
                  key={key}
                  reasoningText={partAny.text}
                />
              );
            }

            if (type === 'text') {
              if (mode === 'view') {
                return (
                  <div key={key}>
                    <MessageContent
                      variant="flat"
                      className={cn({
                        'w-fit break-words rounded-3xl px-5 py-4 text-right text-white shadow-lg bg-gradient-to-br from-sky-400 via-violet-400 to-pink-400 hover:shadow-xl hover:shadow-pink-400/30 transition-all duration-300':
                          message.role === 'user',
                        'bg-white/60 backdrop-blur-sm dark:bg-slate-800/60 rounded-3xl px-5 py-4 text-left shadow-lg border border-orange-200/50 dark:border-slate-600/50 hover:shadow-xl hover:shadow-orange-200/20 dark:hover:shadow-slate-600/20 transition-all duration-300':
                          message.role === 'assistant',
                      })}
                      data-testid="message-content"
                    >
                      <Response>{sanitizeText(partAny.text)}</Response>
                    </MessageContent>
                  </div>
                );
              }

              if (mode === 'edit') {
                return (
                  <div
                    className="flex w-full flex-row items-start gap-3"
                    key={key}
                  >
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
                );
              }
            }

            if (
              type === 'tool-getWeather' ||
              type === 'tool-requestSuggestions' ||
              type === 'tool-addToMemory' ||
              type === 'tool-addToAvroraMemory' ||
              type === 'tool-searchMemory' ||
              type === 'tool-updateSuggestions'
            ) {
              return <ToolWithCode part={part} isReadonly={isReadonly} />;
            }

            if (type === 'tool-createDocument') {
              const { toolCallId } = partAny;

              if (partAny.output && 'error' in partAny.output) {
                return (
                  <div
                    className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-500 dark:bg-red-950/50"
                    key={toolCallId}
                  >
                    Error creating document: {String(partAny.output.error)}
                  </div>
                );
              }

              return (
                <DocumentPreview
                  isReadonly={isReadonly}
                  key={toolCallId}
                  result={partAny.output as any}
                />
              );
            }

            if (type === 'tool-updateDocument') {
              const { toolCallId } = partAny;

              if (partAny.output && 'error' in partAny.output) {
                return (
                  <div
                    className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-500 dark:bg-red-950/50"
                    key={toolCallId}
                  >
                    Error updating document: {String(partAny.output.error)}
                  </div>
                );
              }

              return (
                <div className="relative" key={toolCallId}>
                  <DocumentPreview
                    args={{
                      ...((partAny.output as any) || {}),
                      isUpdate: true,
                    }}
                    isReadonly={isReadonly}
                    result={partAny.output as any}
                  />
                </div>
              );
            }

            return null;
          })}

          {!isReadonly && (
            <MessageActions
              chatId={chatId}
              isLoading={isLoading}
              key={`action-${message.id}`}
              message={message}
              setMode={setMode}
              vote={vote}
            />
          )}
        </div>
      </div>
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
      <div className="flex items-start justify-start gap-3 md:gap-4">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-cyan-400 via-teal-400 to-violet-400 shadow-lg ring-2 ring-cyan-400/30">
          <SparklesIcon size={18} className="text-white" />
        </div>

        <div className="flex w-full flex-col gap-3 md:gap-4">
          <div className="bg-white/60 backdrop-blur-sm dark:bg-slate-800/60 rounded-3xl px-5 py-4 shadow-lg border border-orange-200/50 dark:border-slate-600/50">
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
