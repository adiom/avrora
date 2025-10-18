'use client';

import type { UIMessage } from '@/lib/types/messages';
import cx from 'classnames';
import { AnimatePresence, motion } from 'framer-motion';
import { memo, useState, useEffect } from 'react';
import type { Vote } from '@/lib/db/schema';
import { DocumentToolCall, DocumentToolResult } from './document';
import { PencilEditIcon, SparklesIcon, LoaderIcon } from './icons';
import { Markdown } from './markdown';
import { MessageActions } from './message-actions';
import { PreviewAttachment } from './preview-attachment';
import { Weather } from './weather';
import equal from 'fast-deep-equal';
import { cn, sanitizeText } from '@/lib/utils';
import { Button } from './ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';
import { MessageEditor } from './message-editor';
import { DocumentPreview } from './document-preview';
import { MessageReasoning } from './message-reasoning';
import { MemoryBlock } from './memory-block';
import { MessageAnalytics } from './message-analytics';
import type { UseChatHelpers } from '@ai-sdk/react';

// --- parseUrl: типы событий и парсер NDJSON ---
interface UrlAnalysisStatus {
  type: 'url_analysis_status';
  content: {
    status: 'processing' | 'analyzing' | 'completed';
    message: string;
    url: string;
  };
}
interface UrlContent {
  type: 'url_content';
  content: {
    url: string;
    title: string;
    description: string;
    contentLength: number;
    wordCount: number;
    metadata: Record<string, any>;
  };
}
interface UrlAnalysisResult {
  type: 'url_analysis';
  content: {
    id: string;
    url: string;
    analysisType: string;
    result: any;
    timestamp: string;
  };
}
interface UrlAnalysisError {
  type: 'url_analysis_error';
  content: { error: string; url: string };
}
type UrlEvent =
  | UrlAnalysisStatus
  | UrlContent
  | UrlAnalysisResult
  | UrlAnalysisError;

function parseNdjson(input: string): UrlEvent[] {
  if (typeof input !== 'string') return [];
  return input
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line) as UrlEvent;
      } catch {
        return null as unknown as UrlEvent;
      }
    })
    .filter(Boolean) as UrlEvent[];
}

function UrlAnalysisView({ data }: { data: string }) {
  const events = parseNdjson(data);

  const model = events.reduce(
    (acc, ev: UrlEvent) => {
      if (ev.type === 'url_analysis_status') {
        acc.status = ev.content.status;
        acc.statusMessage = ev.content.message;
        acc.url = ev.content.url;
      } else if (ev.type === 'url_content') {
        acc.url = ev.content.url;
        acc.title = ev.content.title;
        acc.description = ev.content.description;
        acc.wordCount = ev.content.wordCount;
        acc.metadata = ev.content.metadata || {};
      } else if (ev.type === 'url_analysis') {
        acc.analysisType = ev.content.analysisType;
        acc.analysis = ev.content.result;
        acc.timestamp = ev.content.timestamp;
      } else if (ev.type === 'url_analysis_error') {
        acc.error = ev.content.error;
        acc.url = ev.content.url;
      }
      return acc;
    },
    {
      url: '',
      status: undefined as undefined | 'processing' | 'analyzing' | 'completed',
      statusMessage: '',
      title: '',
      description: '',
      wordCount: undefined as number | undefined,
      metadata: {} as Record<string, any>,
      analysisType: '' as string,
      analysis: undefined as any,
      error: '' as string,
      timestamp: '' as string,
    },
  );

  if (!events.length) {
    return (
      <div className="prose prose-sm max-w-none dark:prose-invert">
        <div className="text-muted-foreground">Нет данных анализа</div>
      </div>
    );
  }

  return (
    <div className="prose prose-sm max-w-none dark:prose-invert">
      <div className="space-y-4">
        <div className="rounded-lg border p-3">
          <div className="text-xs text-muted-foreground">URL</div>
          <div className="font-medium break-all">{model.url || '—'}</div>
        </div>

        {(model.title || model.description || model.wordCount != null) && (
          <div className="rounded-lg border p-3 space-y-2">
            <div className="font-semibold">Краткая информация</div>
            {model.title && (
              <div>
                <span className="text-xs text-muted-foreground">
                  Заголовок:
                </span>{' '}
                {model.title}
              </div>
            )}
            {model.description && (
              <div className="text-sm text-muted-foreground">
                {model.description}
              </div>
            )}
            {model.wordCount != null && (
              <div className="text-xs text-muted-foreground">
                Слов: {model.wordCount}
              </div>
            )}
          </div>
        )}

        {model.status && (
          <div className="rounded-lg border p-3 flex items-center gap-2">
            {(model.status === 'processing' ||
              model.status === 'analyzing') && (
              <div className="animate-spin">
                <LoaderIcon />
              </div>
            )}
            <div>
              <div className="font-medium">
                {model.status === 'processing'
                  ? 'Получение содержимого…'
                  : model.status === 'analyzing'
                    ? 'Анализирую…'
                    : 'Завершено'}
              </div>
              {model.statusMessage && (
                <div className="text-xs text-muted-foreground">
                  {model.statusMessage}
                </div>
              )}
            </div>
          </div>
        )}

        {model.error && (
          <div className="rounded-lg border border-destructive/50 bg-destructive/5 p-3">
            <div className="font-semibold text-destructive">Ошибка</div>
            <div className="text-sm">{model.error}</div>
          </div>
        )}

        {model.analysis && (
          <div className="rounded-lg border p-3 space-y-2">
            <div className="font-semibold">
              Результат анализа
              {model.analysisType ? ` (${model.analysisType})` : ''}
            </div>
            {typeof model.analysis === 'string' ? (
              <Markdown>{model.analysis}</Markdown>
            ) : (
              <pre className="text-xs overflow-auto">
                {JSON.stringify(model.analysis, null, 2)}
              </pre>
            )}
            {model.timestamp && (
              <div className="text-xs text-muted-foreground">
                {new Date(model.timestamp).toLocaleString()}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

const PurePreviewMessage = ({
  chatId,
  message,
  vote,
  isLoading,
  setMessages,
  reload,
  isReadonly,
  requiresScrollPadding,
}: {
  chatId: string;
  message: UIMessage;
  vote: Vote | undefined;
  isLoading: boolean;
  setMessages: UseChatHelpers['setMessages'];
  reload: UseChatHelpers['reload'];
  isReadonly: boolean;
  requiresScrollPadding: boolean;
}) => {
  const [mode, setMode] = useState<'view' | 'edit'>('view');

  /* FIXME(@ai-sdk-upgrade-v5): The `experimental_attachments` property has been replaced with the parts array. Please manually migrate following https://ai-sdk.dev/docs/migration-guides/migration-guide-5-0#attachments--file-parts */
  return (
    <AnimatePresence>
      <motion.div
        data-testid={`message-${message.role}`}
        className="w-full mx-auto max-w-3xl px-4 group/message"
        initial={{ y: 5, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        data-role={message.role}
      >
        <div
          className={cn(
            'flex gap-4 w-full group-data-[role=user]/message:ml-auto group-data-[role=user]/message:max-w-2xl',
            {
              'w-full': mode === 'edit',
              'group-data-[role=user]/message:w-fit': mode !== 'edit',
            },
          )}
        >
          {message.role === 'assistant' && (
            <div className="size-8 flex items-center rounded-full justify-center ring-1 shrink-0 ring-border bg-background">
              <div className="translate-y-px">
                <SparklesIcon size={14} />
              </div>
            </div>
          )}

          <div
            className={cn('flex flex-col gap-4 w-full', {
              'min-h-96': message.role === 'assistant' && requiresScrollPadding,
            })}
          >
            {message.experimental_attachments &&
              message.experimental_attachments.length > 0 && (
                <div
                  data-testid={`message-attachments`}
                  className="flex flex-row justify-end gap-2"
                >
                  {message.experimental_attachments.map((attachment) => (
                    <PreviewAttachment
                      key={attachment.url}
                      attachment={attachment}
                    />
                  ))}
                </div>
              )}

            {message.parts?.map((part, index) => {
              const { type } = part;
              const key = `message-${message.id}-part-${index}`;

              if (type === 'reasoning') {
                return (
                  <MessageReasoning
                    key={key}
                    isLoading={isLoading}
                    reasoning={
                      (part as any).text || (part as any).reasoning || ''
                    }
                  />
                );
              }

              if (type === 'text') {
                if (mode === 'view') {
                  return (
                    <div key={key} className="flex flex-row gap-2 items-start">
                      {message.role === 'user' && !isReadonly && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              data-testid="message-edit-button"
                              variant="ghost"
                              className="px-2 h-fit rounded-full text-muted-foreground opacity-0 group-hover/message:opacity-100"
                              onClick={() => {
                                setMode('edit');
                              }}
                            >
                              <PencilEditIcon />
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent>Edit message</TooltipContent>
                        </Tooltip>
                      )}

                      <div
                        data-testid="message-content"
                        className={cn('flex flex-col gap-4', {
                          'bg-primary text-primary-foreground px-3 py-2 rounded-xl':
                            message.role === 'user',
                        })}
                      >
                        <Markdown>
                          {sanitizeText((part as any).text ?? '')}
                        </Markdown>
                      </div>
                    </div>
                  );
                }

                if (mode === 'edit') {
                  return (
                    <div key={key} className="flex flex-row gap-2 items-start">
                      <div className="size-8" />

                      <MessageEditor
                        key={message.id}
                        message={message}
                        setMode={setMode}
                        setMessages={setMessages}
                        reload={reload}
                      />
                    </div>
                  );
                }
              }

              if (type.startsWith('tool-')) {
                const toolName = type.replace('tool-', '');
                const tp = part as any;
                const toolCallId =
                  tp && typeof tp === 'object' ? tp.toolCallId : undefined;
                const state =
                  tp && typeof tp === 'object' ? tp.state : undefined;
                if (!toolCallId || !state) {
                  return null;
                }

                if (state === 'input-available') {
                  const input = (tp as any)?.input;

                  return (
                    <div
                      key={toolCallId}
                      className={cx({
                        skeleton: ['getWeather'].includes(toolName),
                      })}
                    >
                      {toolName === 'getWeather' ? (
                        <Weather />
                      ) : toolName === 'createDocument' ? (
                        <DocumentPreview isReadonly={isReadonly} args={input} />
                      ) : toolName === 'updateDocument' ? (
                        <DocumentToolCall
                          type="update"
                          args={input}
                          isReadonly={isReadonly}
                        />
                      ) : toolName === 'requestSuggestions' ? (
                        <DocumentToolCall
                          type="request-suggestions"
                          args={input}
                          isReadonly={isReadonly}
                        />
                      ) : toolName === 'mcpDeepresearch' ? (
                        <DeepResearchMessage />
                      ) : toolName === 'parseUrl' ? (
                        <div className="rounded-lg border p-3 flex items-center gap-2">
                          <div className="animate-spin">
                            <LoaderIcon />
                          </div>
                          <div>
                            <div className="font-medium">
                              Анализирую страницу…
                            </div>
                            <div className="text-xs text-muted-foreground break-all">
                              {(input as any)?.url}
                              {(input as any)?.analysisType
                                ? ` • ${(input as any).analysisType}`
                                : ''}
                            </div>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  );
                }

                if (state === 'output-available') {
                  const output = (tp as any)?.output;

                  return (
                    <div key={toolCallId}>
                      {toolName === 'getWeather' ? (
                        <Weather weatherAtLocation={output} />
                      ) : toolName === 'createDocument' ? (
                        <DocumentPreview
                          isReadonly={isReadonly}
                          result={output}
                        />
                      ) : toolName === 'updateDocument' ? (
                        <DocumentToolResult
                          type="update"
                          result={output}
                          isReadonly={isReadonly}
                        />
                      ) : toolName === 'requestSuggestions' ? (
                        <DocumentToolResult
                          type="request-suggestions"
                          result={output}
                          isReadonly={isReadonly}
                        />
                      ) : toolName === 'mcpDeepresearch' ? (
                        <DeepResearchResult result={output} />
                      ) : toolName === 'parseUrl' ? (
                        typeof output === 'string' ? (
                          <UrlAnalysisView data={output} />
                        ) : (
                          <pre className="text-xs overflow-auto">
                            {JSON.stringify(output, null, 2)}
                          </pre>
                        )
                      ) : toolName === 'searchMemory' ||
                        toolName === 'addToMemory' ||
                        toolName === 'addToAvroraMemory' ? (
                        <MemoryBlock>{output}</MemoryBlock>
                      ) : (
                        <pre>{JSON.stringify(output, null, 2)}</pre>
                      )}
                    </div>
                  );
                }
              }
            })}

            {!isReadonly && (
              <MessageActions
                key={`action-${message.id}`}
                chatId={chatId}
                message={message}
                vote={vote}
                isLoading={isLoading}
              />
            )}

            {message.role === 'assistant' && !isLoading && (
              <MessageAnalytics messageId={message.id} />
            )}
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};

export const PreviewMessage = memo(
  PurePreviewMessage,
  (prevProps, nextProps) => {
    if (prevProps.isLoading !== nextProps.isLoading) return false;
    if (prevProps.message.id !== nextProps.message.id) return false;
    if (prevProps.requiresScrollPadding !== nextProps.requiresScrollPadding)
      return false;
    if (!equal(prevProps.message.parts, nextProps.message.parts)) return false;
    if (!equal(prevProps.vote, nextProps.vote)) return false;

    return true;
  },
);

interface ThinkingMessageProps {
  status: 'submitted' | 'streaming' | 'ready' | 'idle';
  messages?: Array<UIMessage>;
}

export const ThinkingMessage = ({
  status,
  messages = [],
}: ThinkingMessageProps) => {
  const [dots, setDots] = useState('');
  const [phase, setPhase] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [actionLog, setActionLog] = useState<string[]>([]);

  const phases = [
    'Анализирую запрос...',
    'Ищу в памяти...',
    'Генерирую ответ...',
    'Почти готово...',
  ];

  // Получаем информацию о текущих tool calls
  const getCurrentToolCalls = () => {
    if (!messages.length) return [];

    const lastMessage = messages[messages.length - 1];
    if (lastMessage.role !== 'assistant' || !lastMessage.parts) return [];

    return lastMessage.parts
      .filter(
        (part: any) =>
          part.type.startsWith('tool-') && part.state === 'input-available',
      )
      .map((part: any) => part.type.replace('tool-', ''));
  };

  const currentToolCalls = getCurrentToolCalls();
  const hasActiveTools = currentToolCalls.length > 0;

  // Отслеживаем изменения в tool calls и добавляем в лог
  useEffect(() => {
    if (hasActiveTools) {
      const toolNames = currentToolCalls.map((tool) => {
        switch (tool) {
          case 'searchMemory':
            return 'поиск в памяти';
          case 'addToMemory':
            return 'сохранение в память';
          case 'addToAvroraMemory':
            return 'сохранение в память Авроры';
          case 'getWeather':
            return 'получение погоды';
          case 'createDocument':
            return 'создание документа';
          case 'updateDocument':
            return 'обновление документа';
          case 'parseUrl':
            return 'анализ ссылки';
          case 'mcpDeepresearch':
            return 'глубокое исследование';
          default:
            return tool;
        }
      });

      const newAction = `🔧 Запускаю ${toolNames.join(', ')}...`;
      setActionLog((prev) => {
        if (!prev.includes(newAction)) {
          return [...prev, newAction];
        }
        return prev;
      });
    }
  }, [currentToolCalls, hasActiveTools]);

  // Отслеживаем завершение обработки
  useEffect(() => {
    if (status === 'ready' || status === 'idle') {
      const completedAction = '✅ Обработка завершена';
      setActionLog((prev) => {
        if (!prev.includes(completedAction)) {
          return [...prev, completedAction];
        }
        return prev;
      });
    }
  }, [status]);

  // Добавляем начальное действие при первом рендере
  useEffect(() => {
    if (messages.length > 0 && actionLog.length === 0) {
      const initialAction = '🚀 Начинаю обработку запроса...';
      setActionLog([initialAction]);
    }
  }, [messages.length, actionLog.length]);

  useEffect(() => {
    const start = Date.now();

    const dotsInterval = setInterval(() => {
      setDots((prev) => (prev.length >= 3 ? '' : `${prev}.`));
    }, 500);

    const phaseInterval = setInterval(() => {
      setPhase((prev) => (prev + 1) % phases.length);
    }, 3000);

    const timerInterval = setInterval(() => {
      setElapsed(Math.floor((Date.now() - start) / 1000));
    }, 1000);

    return () => {
      clearInterval(dotsInterval);
      clearInterval(phaseInterval);
      clearInterval(timerInterval);
    };
  }, []);

  // Определяем текущее сообщение
  const getCurrentMessage = () => {
    if (status === 'ready' || status === 'idle') {
      return 'ОК';
    }

    if (hasActiveTools) {
      return 'Выполняю инструменты...';
    }

    return phases[phase];
  };

  const getStatusIcon = () => {
    if (status === 'ready' || status === 'idle') {
      return <div className="w-2 h-2 bg-green-500 rounded-full" />;
    }

    if (hasActiveTools) {
      return (
        <div className="animate-spin w-2 h-2 border-2 border-blue-500 border-t-transparent rounded-full" />
      );
    }

    return <div className="animate-pulse w-2 h-2 bg-blue-500 rounded-full" />;
  };

  return (
    <motion.div
      data-testid="message-assistant-loading"
      className="w-full mx-auto max-w-3xl px-4 group/message"
      initial={{ y: 5, opacity: 0 }}
      animate={{ y: 0, opacity: 1, transition: { delay: 0.5 } }}
      data-role="assistant"
    >
      <div className="flex gap-4 w-full">
        <div className="size-8 flex items-center rounded-full justify-center ring-1 shrink-0 ring-border">
          <div className="animate-pulse">
            <SparklesIcon size={14} />
          </div>
        </div>

        <div className="flex flex-col gap-2 w-full">
          <div className="flex flex-col gap-4 text-muted-foreground">
            <div className="flex items-center gap-2">
              {getStatusIcon()}
              <span>{getCurrentMessage()}</span>
              {status !== 'ready' && status !== 'idle' && (
                <span className="animate-pulse">{dots}</span>
              )}
            </div>

            {/* Лог действий Авроры */}
            {actionLog.length > 0 && (
              <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-3 border">
                <div className="text-xs font-medium text-gray-600 dark:text-gray-400 mb-2">
                  Действия Авроры:
                </div>
                <div className="space-y-1">
                  {actionLog.map((action) => (
                    <div
                      key={action}
                      className="text-xs text-gray-700 dark:text-gray-300"
                    >
                      {action}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="text-xs text-muted-foreground/70">
              {status === 'ready' || status === 'idle'
                ? 'Готово к работе'
                : elapsed > 5
                  ? `Обрабатываю уже ${elapsed}с...`
                  : 'Это может занять несколько секунд...'}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export const DeepResearchMessage = () => {
  const role = 'assistant';

  return (
    <motion.div
      data-testid="message-assistant-researching"
      className="w-full mx-auto max-w-3xl px-4 group/message min-h-96"
      initial={{ y: 5, opacity: 0 }}
      animate={{ y: 0, opacity: 1, transition: { delay: 1 } }}
      data-role={role}
    >
      <div
        className={cx(
          'flex gap-4 group-data-[role=user]/message:px-3 w-full group-data-[role=user]/message:w-fit group-data-[role=user]/message:ml-auto group-data-[role=user]/message:max-w-2xl group-data-[role=user]/message:py-2 rounded-xl',
          {
            'group-data-[role=user]/message:bg-muted': true,
          },
        )}
      >
        <div className="size-8 flex items-center rounded-full justify-center ring-1 shrink-0 ring-border">
          <SparklesIcon size={14} />
        </div>

        <div className="flex flex-col gap-2 w-full">
          <div className="flex flex-col gap-4 text-muted-foreground">
            <div className="flex items-center gap-2">
              <div className="animate-spin">
                <LoaderIcon />
              </div>
              <span>Провожу глубокое исследование...</span>
            </div>
            <div className="text-sm text-muted-foreground/70">
              Это может занять некоторое время. Я анализирую информацию и
              готовлю подробный ответ.
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export const DeepResearchResult = ({ result }: { result: string }) => {
  // Функция для очистки системных символов
  const cleanMessage = (text: string) => {
    return text
      .replace(/data: /g, '') // Удаляем префикс data:
      .replace(/\\n/g, '\n') // Заменяем \n на реальные переносы строк
      .replace(/\\"/g, '"') // Заменяем экранированные кавычки
      .replace(/\\t/g, '  ') // Заменяем табуляцию на пробелы
      .trim(); // Убираем лишние пробелы в начале и конце
  };

  // Проверяем, является ли результат JSON-строкой
  if (result.startsWith('data: {')) {
    try {
      // Извлекаем JSON из строки data: {...}
      const jsonStr = cleanMessage(result);
      const data = JSON.parse(jsonStr);

      // Если это сообщение о начале исследования
      if (data.status === 'started') {
        return (
          <div className="prose prose-sm max-w-none dark:prose-invert">
            <div className="text-muted-foreground">Исследование начато...</div>
          </div>
        );
      }

      // Если это финальное сообщение с результатами
      if (data.status === 'done') {
        return (
          <div className="prose prose-sm max-w-none dark:prose-invert">
            <div className="space-y-6">
              <Markdown>{cleanMessage(data.message)}</Markdown>
            </div>
          </div>
        );
      }
    } catch (e) {
      console.error('Error parsing JSON:', e);
    }
  }

  // Если это markdown или другой формат
  return (
    <div className="prose prose-sm max-w-none dark:prose-invert">
      <div className="space-y-6">
        <Markdown>{cleanMessage(result)}</Markdown>
      </div>
    </div>
  );
};
