'use client';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { MessageAnalyticsBadge } from '@/components/message-analytics-badge';
import { MessageReasoning } from '@/components/message-reasoning';
import { DocumentPreview } from '@/components/document-preview';
import { PreviewAttachment } from '@/components/preview-attachment';
import { ToolWithCode } from '@/components/ai-elements/tool-with-code';
import { Response } from '@/components/ai-elements/response';
import { cn, sanitizeText } from '@/lib/utils';
import { Sparkles, Bookmark, Wrench, CheckCircle, XCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import type { MessageAnalytics } from '@/lib/db/schema';

export type MessageRole = 'user' | 'assistant' | 'system';

export interface ToolCall {
  name: string;
  args?: Record<string, any>;
  result?: any;
  durationMs?: number;
  error?: string;
  timestamp?: number;
}

export interface AvroraMessageProps {
  /** Роль отправителя (для chat) или направление (для inbox) */
  role?: MessageRole;
  id: string;
  direction?: 'incoming' | 'outgoing';
  /** Текст сообщения (для простых сообщений) */
  text?: string;
  /** Parts сообщения (для chat) */
  parts?: any[];
  /** Время отправки */
  timestamp: Date | string;
  /** Было ли сообщение сгенерировано Авророй */
  generatedByAvrora?: boolean;
  /** Данные отправителя */
  sender?: {
    name?: string;
    avatarUrl?: string;
    initials?: string;
  };
  /** Показывать ли аватар */
  showAvatar?: boolean;
  /** Показывать ли кнопку сохранения в room */
  showSaveButton?: boolean;
  /** Callback для сохранения в room */
  onSaveToRoom?: () => void;
  /** Дополнительные действия (кнопки) */
  actions?: ReactNode;
  /** Дополнительный className */
  className?: string;
  /** Вариант отображения (для совместимости с chat) */
  variant?: 'contained' | 'flat';
  /** Аналитика сообщения */
  analytics?: MessageAnalytics | null;
  /** Вызовы инструментов */
  toolCalls?: ToolCall[];
  /** Показывать ли tool calls */
  showToolCalls?: boolean;
  /** Дополнительный контент (для tools, documents) */
  extraContent?: ReactNode;
  /** Режим loading */
  isLoading?: boolean;
  /** Read-only режим */
  isReadonly?: boolean;
}

export function AvroraMessage({
  role,
  direction,
  id,
  text,
  parts,
  timestamp,
  generatedByAvrora = false,
  sender,
  showAvatar = false,
  showSaveButton = false,
  onSaveToRoom,
  actions,
  className,
  variant = 'contained',
  analytics,
  toolCalls,
  showToolCalls = true,
  extraContent,
  isLoading = false,
  isReadonly = false,
}: AvroraMessageProps) {
  // Определяем направление на основе роли или direction
  const _isIncoming = role
    ? role === 'assistant' || role === 'system'
    : direction === 'incoming';
  const isUser = role === 'user' || direction === 'outgoing';
  const isAssistant = role === 'assistant';
  const isSystem = role === 'system';

  const formattedTime =
    typeof timestamp === 'string'
      ? timestamp
      : new Date(timestamp).toLocaleTimeString('ru-RU', {
          hour: '2-digit',
          minute: '2-digit',
        });

  // Определяем данные отправителя по умолчанию
  const defaultSender = isAssistant
    ? { name: 'Аврора', initials: 'АВ', avatarUrl: undefined }
    : isUser
      ? { name: 'Вы', initials: 'Я', avatarUrl: undefined }
      : sender;

  const finalSender = sender || defaultSender;

  // Извлекаем attachments из parts
  const attachments =
    parts
      ?.filter((p: any) => p.type === 'file')
      .map((p: any) => ({
        name: p.filename ?? 'file',
        contentType: p.mediaType,
        url: p.url,
      })) || [];

  // Извлекаем текст из parts если text не передан
  const messageText =
    text || parts?.find((p: any) => p.type === 'text')?.text || '';

  // Для системных сообщений - центрированный стиль
  if (isSystem) {
    return (
      <div className={cn('flex justify-center py-2', className)}>
        <div className="text-xs text-muted-foreground bg-muted/50 px-3 py-1 rounded-full">
          {messageText}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex group relative',
        isUser ? 'justify-end' : 'justify-start',
        className,
      )}
    >
      {/* Аватар для входящих/assistant */}
      {showAvatar && !isUser && finalSender && (
        <Avatar className="ring-2 ring-blue-500/20 shadow-md mr-3 mt-1 flex-shrink-0">
          {finalSender.avatarUrl && <AvatarImage src={finalSender.avatarUrl} />}
          <AvatarFallback
            className={cn(
              'text-white font-semibold text-xs',
              isAssistant
                ? 'bg-gradient-to-br from-purple-500 to-pink-600'
                : 'bg-gradient-to-br from-blue-500 to-purple-600',
            )}
          >
            {finalSender.initials ||
              finalSender.name?.slice(0, 2).toUpperCase() ||
              'U'}
          </AvatarFallback>
        </Avatar>
      )}

      {/* Контейнер сообщения */}
      <div className="flex flex-col max-w-[70%] md:max-w-[85%] gap-2">
        {/* Имя отправителя (опционально) */}
        {showAvatar && !isUser && finalSender?.name && (
          <span className="text-xs text-muted-foreground ml-1">
            {finalSender.name}
          </span>
        )}

        {/* Attachments */}
        {attachments.length > 0 && (
          <div className="flex flex-row justify-end gap-2">
            {attachments.map((attachment: any, index: number) => (
              <PreviewAttachment key={index} attachment={attachment} />
            ))}
          </div>
        )}

        {/* Reasoning */}
        {parts?.map((part: any, index: number) => {
          if (part.type === 'reasoning' && part.text?.trim().length > 0) {
            return (
              <MessageReasoning
                key={`reasoning-${index}`}
                isLoading={isLoading}
                reasoningText={part.text}
              />
            );
          }
          return null;
        })}

        {/* Тело сообщения */}
        {messageText && (
          <div
            className={cn(
              'rounded-2xl px-4 py-3 shadow-sm max-w-full',
              variant === 'flat' && isAssistant
                ? 'bg-transparent border-0 shadow-none px-0'
                : isUser
                  ? 'bg-gradient-to-br from-blue-500 to-blue-600 text-white shadow-lg'
                  : 'bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-800 dark:to-gray-900 border border-gray-200 dark:border-gray-700',
            )}
          >
            <Response>{sanitizeText(messageText)}</Response>

            {/* Tool Calls */}
            {showToolCalls && toolCalls && toolCalls.length > 0 && (
              <div className="mt-3 space-y-2">
                {toolCalls.map((tool, idx) => (
                  <div
                    key={idx}
                    className={cn(
                      'rounded-lg p-2.5 text-xs border',
                      isUser
                        ? 'bg-white/20 border-white/30'
                        : 'bg-muted/50 border-border',
                    )}
                  >
                    <div className="flex items-start gap-2">
                      <div
                        className={cn(
                          'p-1 rounded',
                          tool.error
                            ? 'bg-red-500/10 text-red-600'
                            : 'bg-blue-500/10 text-blue-600',
                        )}
                      >
                        {tool.error ? (
                          <XCircle className="w-3 h-3" />
                        ) : (
                          <Wrench className="w-3 h-3" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium font-mono">
                            {tool.name}
                          </span>
                          {tool.durationMs && (
                            <span
                              className={cn(
                                'text-[10px] opacity-60',
                                isUser ? 'text-white' : 'text-muted-foreground',
                              )}
                            >
                              {tool.durationMs}ms
                            </span>
                          )}
                          {!tool.error && tool.result && (
                            <CheckCircle className="w-3 h-3 text-green-600" />
                          )}
                        </div>
                        {tool.error && (
                          <div className="mt-1 text-red-600 dark:text-red-400">
                            {tool.error}
                          </div>
                        )}
                        {tool.args && Object.keys(tool.args).length > 0 && (
                          <details className="mt-1">
                            <summary
                              className={cn(
                                'cursor-pointer opacity-70 hover:opacity-100',
                                isUser ? 'text-white' : 'text-muted-foreground',
                              )}
                            >
                              Аргументы
                            </summary>
                            <pre
                              className={cn(
                                'mt-1 text-[10px] overflow-x-auto p-1 rounded bg-gray-100 dark:bg-gray-800',
                                isUser
                                  ? 'bg-white/10'
                                  : 'bg-muted dark:bg-muted/50',
                              )}
                            >
                              {JSON.stringify(tool.args, null, 2)}
                            </pre>
                          </details>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Метка Avrora */}
            {generatedByAvrora && (
              <div className="flex items-center gap-1 mt-2 text-xs opacity-70">
                <Sparkles className="w-3 h-3" />
                <span>Avrora</span>
              </div>
            )}

            {/* Время и аналитика */}
            <div className="flex items-center gap-2 mt-2">
              <p className="text-xs opacity-70">{formattedTime}</p>
              {analytics && <MessageAnalyticsBadge analytics={analytics} />}
            </div>
          </div>
        )}

        {/* Tool parts из AI SDK */}
        {parts?.map((part: any, index: number) => {
          const key = `part-${index}`;
          const { type } = part;

          // ToolWithCode для стандартных tools
          if (
            type === 'tool-getWeather' ||
            type === 'tool-requestSuggestions' ||
            type === 'tool-addToMemory' ||
            type === 'tool-addToAvroraMemory' ||
            type === 'tool-searchMemory' ||
            type === 'tool-updateSuggestions'
          ) {
            return (
              <ToolWithCode key={key} part={part} isReadonly={isReadonly} />
            );
          }

          // Document tools
          if (type === 'tool-createDocument') {
            if (part.output && 'error' in part.output) {
              return (
                <div
                  key={key}
                  className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-500 dark:bg-red-950/50"
                >
                  Error creating document: {String(part.output.error)}
                </div>
              );
            }
            return (
              <DocumentPreview
                key={key}
                isReadonly={isReadonly}
                result={part.output}
              />
            );
          }

          if (type === 'tool-updateDocument') {
            if (part.output && 'error' in part.output) {
              return (
                <div
                  key={key}
                  className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-500 dark:bg-red-950/50"
                >
                  Error updating document: {String(part.output.error)}
                </div>
              );
            }
            return (
              <div key={key} className="relative">
                <DocumentPreview
                  args={{ ...(part.output || {}), isUpdate: true }}
                  isReadonly={isReadonly}
                  result={part.output}
                />
              </div>
            );
          }

          return null;
        })}

        {/* Дополнительный контент */}
        {extraContent}

        <a href={`/avrora/message/${id}`}>UUID</a>

        {/* Дополнительные действия под сообщением */}
        {actions && <div className="mt-2">{actions}</div>}
      </div>

      {/* Кнопка сохранения в room (для обратной совместимости) */}
      {showSaveButton && !isUser && onSaveToRoom && (
        <Button
          variant="ghost"
          size="icon"
          className="opacity-0 group-hover:opacity-100 transition-opacity h-8 w-8 ml-2"
          onClick={onSaveToRoom}
          title="Сохранить в room"
        >
          <Bookmark className="w-4 h-4" />
        </Button>
      )}

      {/* Аватар для исходящих/user */}
      {showAvatar && isUser && finalSender && (
        <Avatar className="ring-2 ring-blue-500/20 shadow-md ml-3 mt-1 flex-shrink-0">
          {finalSender.avatarUrl && <AvatarImage src={finalSender.avatarUrl} />}
          <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-600 text-white font-semibold text-xs">
            {finalSender.initials ||
              finalSender.name?.slice(0, 2).toUpperCase() ||
              'Я'}
          </AvatarFallback>
        </Avatar>
      )}
    </div>
  );
}
