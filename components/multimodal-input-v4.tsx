'use client';

// MultimodalInputV4: Refactored version of V2 with
// - isolated upload logic (validation, concurrency, abort)
// - improved drag & drop handling (depth counter)
// - immediate optimistic reset after send
// - accessibility labels
// - optional reduced motion awareness
// External API kept identical to simplify replacement.

import React, {
  useState,
  useRef,
  useEffect,
  useCallback,
  useMemo,
} from 'react';
import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  PromptInput,
  PromptInputBody,
  PromptInputTextarea,
  PromptInputFooter,
  PromptInputTools,
  PromptInputSubmit,
  PromptInputAttachments,
  PromptInputAttachment,
  PromptInputSpeechButton,
  type PromptInputMessage,
} from '@/components/ai-elements/prompt-input';
import { MultimodalInputOrb } from './MultimodalInputOrb';
import { cn, generateUUID } from '@/lib/utils';
import type { UIMessage } from '@/lib/types/messages';
import type { UseChatHelpers } from '@ai-sdk/react';
import type { Session } from 'next-auth';
import type { VisibilityType } from './visibility-selector';
import { chatModels } from '@/lib/ai/models';
import { entitlementsByUserType } from '@/lib/ai/entitlements';

// Dynamic heavy visual only if motion preferred
const PulsingBorder = dynamic(
  () =>
    import('@paper-design/shaders-react').then((mod) => ({
      default: mod.PulsingBorder,
    })),
  { ssr: false },
);

interface MultimodalInputV4Props {
  chatId: string;
  input: string;
  setInput: (input: string) => void;
  status: UseChatHelpers<UIMessage>['status'];
  stop: UseChatHelpers<UIMessage>['stop'];
  attachments: Array<{ url: string; name: string; contentType: string }>;
  setAttachments: React.Dispatch<
    React.SetStateAction<
      Array<{ url: string; name: string; contentType: string }>
    >
  >;
  messages: UIMessage[];
  setMessages: UseChatHelpers<UIMessage>['setMessages'];
  sendMessage: UseChatHelpers<UIMessage>['sendMessage'];
  className?: string;
  selectedVisibilityType: VisibilityType; // kept for parity (not directly used)
  selectedModelId: string;
  setSelectedModelId: (modelId: string) => void;
  session: Session;
  isHomePage?: boolean;
}

// Upload configuration
const ALLOWED_MIME_PREFIXES = ['image/', 'text/', 'application/pdf'];
const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25MB
const MAX_CONCURRENT_UPLOADS = 3;

type UploadEntry = {
  id: string;
  name: string;
  status: 'queued' | 'uploading' | 'done' | 'error' | 'aborted';
  error?: string;
};

export function MultimodalInputV4(props: MultimodalInputV4Props) {
  const {
    chatId,
    input,
    setInput,
    status,
    stop,
    attachments,
    setAttachments,
    messages,
    setMessages,
    sendMessage,
    className,
    selectedModelId,
    setSelectedModelId,
    session,
    isHomePage = false,
  } = props;

  const router = useRouter();
  const [isFocused, setIsFocused] = useState(false);
  const [dragDepth, setDragDepth] = useState(0);
  const isDragging = dragDepth > 0;

  // Upload queue state
  const [uploadEntries, setUploadEntries] = useState<UploadEntry[]>([]);
  const abortControllersRef = useRef<Record<string, AbortController>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Areas & models
  const userType = session?.user?.type || 'guest';
  const { availableChatModelIds } = entitlementsByUserType[userType];
  const allowedChatModelIds = useMemo(
    () => new Set(availableChatModelIds),
    [availableChatModelIds],
  );
  const availableChatModels = useMemo(
    () => chatModels.filter((m) => allowedChatModelIds.has(m.id)),
    [allowedChatModelIds],
  );

  const handleModelSelect = useCallback(
    (modelId: string) => setSelectedModelId(modelId),
    [setSelectedModelId],
  );

  // Drag & drop global listeners (depth counting)
  useEffect(() => {
    const onDragEnter = (e: DragEvent) => {
      if (e.dataTransfer?.types?.includes('Files')) {
        setDragDepth((d) => d + 1);
      }
    };
    const onDragLeave = (e: DragEvent) => {
      if (e.dataTransfer?.types?.includes('Files')) {
        setDragDepth((d) => Math.max(0, d - 1));
      }
    };
    const onDrop = (e: DragEvent) => {
      if (e.dataTransfer?.files?.length) {
        e.preventDefault();
        setDragDepth(0);
        handleIncomingFiles(Array.from(e.dataTransfer.files));
      } else {
        setDragDepth(0);
      }
    };
    document.addEventListener('dragenter', onDragEnter);
    document.addEventListener('dragleave', onDragLeave);
    document.addEventListener('drop', onDrop);
    document.addEventListener('dragover', (e) => {
      if (e.dataTransfer?.types?.includes('Files')) {
        e.preventDefault();
      }
    });
    return () => {
      document.removeEventListener('dragenter', onDragEnter);
      document.removeEventListener('dragleave', onDragLeave);
      document.removeEventListener('drop', onDrop);
    };
  }, []);

  // Reset after streaming completion (fallback)
  useEffect(() => {
    if (status === 'streaming') {
      setInput('');
      setAttachments([]);
    }
  }, [status, setInput, setAttachments]);

  // Upload helpers
  const validateFile = (file: File): string | undefined => {
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return 'Файл слишком большой';
    }
    if (!ALLOWED_MIME_PREFIXES.some((p) => file.type.startsWith(p))) {
      return 'Недопустимый тип файла';
    }
    return undefined;
  };

  const enqueueFiles = (files: File[]) => {
    setUploadEntries((prev) => [
      ...prev,
      ...files.map((f) => ({
        id: generateUUID(),
        name: f.name,
        status: 'queued',
      })),
    ]);
  };

  const handleIncomingFiles = (files: File[]) => {
    const valid: File[] = [];
    const invalidEntries: UploadEntry[] = [];
    files.forEach((file) => {
      const err = validateFile(file);
      if (err) {
        invalidEntries.push({
          id: generateUUID(),
          name: file.name,
          status: 'error',
          error: err,
        });
      } else {
        valid.push(file);
      }
    });
    if (invalidEntries.length) {
      setUploadEntries((prev) => [...prev, ...invalidEntries]);
    }
    if (valid.length) {
      enqueueFiles(valid);
    }
    // Start processing queue
    processQueue(valid);
  };

  const processQueue = async (newFiles: File[]) => {
    // Concurrency limiter: process sequentially in batches
    let index = 0;
    const runNextBatch = async () => {
      const batch = newFiles.slice(index, index + MAX_CONCURRENT_UPLOADS);
      if (!batch.length) {
        return;
      }
      await Promise.all(batch.map((f) => uploadFile(f)));
      index += MAX_CONCURRENT_UPLOADS;
      await runNextBatch();
    };
    runNextBatch();
  };

  const uploadFile = async (file: File) => {
    const entryId = uploadEntries.find(
      (e) => e.name === file.name && e.status === 'queued',
    )?.id;
    if (!entryId) {
      return;
    }
    setUploadEntries((prev) =>
      prev.map((e) => (e.id === entryId ? { ...e, status: 'uploading' } : e)),
    );
    const controller = new AbortController();
    abortControllersRef.current[entryId] = controller;
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/files/upload', {
        method: 'POST',
        body: form,
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`Upload failed: ${res.status}`);
      }
      const json = await res.json().catch(() => null);
      const url = json?.url ?? json?.pathname;
      if (!url) {
        throw new Error('No URL returned');
      }
      setAttachments((prev) => [
        ...prev,
        {
          url,
          name: json?.pathname ?? file.name,
          contentType: json?.contentType ?? file.type,
        },
      ]);
      setUploadEntries((prev) =>
        prev.map((e) => (e.id === entryId ? { ...e, status: 'done' } : e)),
      );
    } catch (err: any) {
      setUploadEntries((prev) =>
        prev.map((e) =>
          e.id === entryId
            ? {
                ...e,
                status: controller.signal.aborted ? 'aborted' : 'error',
                error: err?.message || 'Ошибка загрузки',
              }
            : e,
        ),
      );
    } finally {
      delete abortControllersRef.current[entryId];
    }
  };

  const abortUpload = (id: string) => {
    const c = abortControllersRef.current[id];
    if (c) {
      c.abort();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) {
      return;
    }
    handleIncomingFiles(Array.from(files));
    e.target.value = '';
  };

  // Submission logic
  const canSubmit =
    (input.trim().length > 0 || attachments.length > 0) &&
    uploadEntries.every(
      (e) => e.status !== 'uploading' && e.status !== 'queued',
    );

  const handleSubmit = useCallback(
    (message: PromptInputMessage) => {
      const rawText = message.text ?? '';
      const trimmedText = rawText.trim();
      if (!trimmedText && attachments.length === 0) {
        return;
      }
      try {
        if (isHomePage) {
          const newChatId = generateUUID();
          const urlParams = new URLSearchParams();
          urlParams.set('query', trimmedText);
          if (attachments.length) {
            urlParams.set('attachments', JSON.stringify(attachments));
          }
          router.push(`/chat/${newChatId}?${urlParams.toString()}`);
          return;
        }
        const fileParts = attachments.map((att) => ({
          type: 'file' as const,
          url: att.url,
          mediaType: att.contentType,
        }));
        const uiMessage: UIMessage = {
          id: generateUUID(),
          role: 'user',
          parts: [{ type: 'text', text: trimmedText }, ...fileParts],
        };
        // optimistic reset BEFORE network to improve UX
        setInput('');
        setAttachments([]);
        sendMessage(uiMessage, {
          body: { selectedChatModel: selectedModelId },
        });
      } catch (err) {
        // On error we do nothing special for now
        console.error('Error sending message', err);
      }
    },
    [
      attachments,
      isHomePage,
      router,
      selectedModelId,
      sendMessage,
      setInput,
      setAttachments,
    ],
  );

  // Reduced motion preference
  const prefersReducedMotion = useMemo(() => {
    if (typeof window === 'undefined') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  return (
    <div className="w-full max-w-4xl relative mx-auto">
      <div className="relative">
        <MultimodalInputOrb isActive={isFocused} />
        {!prefersReducedMotion && isFocused && (
          <motion.div
            className="absolute w-full h-full z-0 flex items-center justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6 }}
          >
            <PulsingBorder
              style={{ height: '146.5%', minWidth: '143%' }}
              colorBack="hsl(0, 0%, 0%, 0)"
              roundness={0.18}
              thickness={0}
              softness={0}
              intensity={0.3}
              bloom={2}
              spots={2}
              spotSize={0.25}
              pulse={0}
              smoke={0.35}
              smokeSize={0.4}
              scale={0.7}
              rotation={0}
              offsetX={0}
              offsetY={0}
              speed={1}
              colors={[
                'hsl(25, 95%, 53%)',
                'hsl(330, 81%, 60%)',
                'hsl(280, 100%, 70%)',
                'hsl(200, 100%, 50%)',
                'hsl(180, 100%, 40%)',
              ]}
            />
          </motion.div>
        )}
        <motion.div
          className="relative bg-transparent backdrop-blur-sm rounded-2xl p-4 z-10 shadow-lg"
          animate={{
            borderColor: isFocused ? '#f97316' : '#fed7aa',
          }}
          transition={{ duration: 0.4, delay: 0.05 }}
          style={{ borderWidth: '1px', borderStyle: 'solid' }}
        >
          <div className="relative w-full flex flex-col gap-4">
            <TooltipProvider>
              <PromptInput
                onSubmit={handleSubmit}
                globalDrop={true}
                className={cn(
                  'min-h-[80px] resize-none bg-transparent border-0 text-blue-700 text-base placeholder:text-zinc-500 focus:ring-0 focus:outline-none',
                  className,
                )}
              >
                <PromptInputBody className="border-0">
                  {isDragging && (
                    <div
                      className="absolute inset-0 z-10 flex items-center justify-center rounded-3xl bg-blue-500/10 backdrop-blur-sm"
                      aria-label="Зона для перетаскивания файлов"
                    >
                      <div className="flex items-center gap-2 rounded-lg bg-blue-500/20 px-4 py-2 text-blue-700">
                        <svg
                          className="h-5 w-5"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          aria-hidden="true"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                          />
                        </svg>
                        <span className="text-sm font-medium">
                          Перетащите файлы сюда
                        </span>
                      </div>
                    </div>
                  )}
                  <PromptInputAttachments>
                    {(attachment) => (
                      <PromptInputAttachment data={attachment} />
                    )}
                  </PromptInputAttachments>
                  {/* Temporary list for upload status / errors */}
                  {uploadEntries.some((e) => e.status !== 'done') && (
                    <div
                      className="px-4 pt-2 flex flex-col gap-1"
                      aria-live="polite"
                    >
                      {uploadEntries.map((e) => (
                        <div
                          key={e.id}
                          className="text-xs flex items-center gap-2"
                        >
                          <span
                            className={cn(
                              e.status === 'error' && 'text-red-600',
                              e.status === 'uploading' &&
                                'text-blue-600 animate-pulse',
                              e.status === 'queued' && 'text-muted-foreground',
                              e.status === 'aborted' && 'text-yellow-600',
                            )}
                          >
                            {e.name}
                          </span>
                          <span className="text-muted-foreground">
                            {e.status === 'queued' && 'в очереди'}
                            {e.status === 'uploading' && 'загрузка...'}
                            {e.status === 'done' && 'готово'}
                            {e.status === 'error' && e.error}
                            {e.status === 'aborted' && 'отменено'}
                          </span>
                          {['uploading', 'queued'].includes(e.status) && (
                            <button
                              type="button"
                              onClick={() => abortUpload(e.id)}
                              className="text-[10px] text-red-600 hover:underline"
                              aria-label="Отменить загрузку"
                            >
                              отменить
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  <PromptInputTextarea
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onFocus={() => setIsFocused(true)}
                    onBlur={() => setIsFocused(false)}
                    placeholder="Напишите сообщение или прикрепите файлы..."
                    aria-label="Текстовое сообщение"
                    className="min-h-[28px] max-h-[calc(75dvh)] resize-none border-0 bg-transparent px-4 py-3 text-base focus-visible:ring-0 focus-visible:ring-offset-0 placeholder:text-muted-foreground/70"
                  />
                </PromptInputBody>
                <PromptInputFooter className="flex items-center justify-between p-3 border-0">
                  <PromptInputTools className="flex items-center gap-2 border-0">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label="Прикрепить файлы"
                          className="h-9 w-9 rounded-lg hover:bg-orange-100/50 dark:hover:bg-slate-700/50 transition-colors duration-200"
                        >
                          <svg
                            className="h-5 w-5"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            aria-hidden="true"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828L18 9.828a4 4 0 10-5.657-5.657L6.343 10.172a6 6 0 108.485 8.485L20 13.657"
                            />
                          </svg>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent>
                        <DropdownMenuItem
                          onSelect={() => fileInputRef.current?.click()}
                          aria-label="Выбрать файлы"
                        >
                          <svg
                            className="mr-2 h-4 w-4"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            aria-hidden="true"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828L18 9.828a4 4 0 10-5.657-5.657L6.343 10.172a6 6 0 108.485 8.485L20 13.657"
                            />
                          </svg>
                          Файлы
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <PromptInputSpeechButton
                      onTranscriptionChange={setInput}
                      className="h-9 w-9 rounded-lg hover:bg-orange-100/50 dark:hover:bg-slate-700/50 transition-colors duration-200"
                      aria-label="Голосовой ввод"
                    />

                    {/* Model Selector */}
                    <Select
                      value={selectedModelId}
                      onValueChange={handleModelSelect}
                    >
                      <SelectTrigger
                        aria-label="Модель"
                        className="bg-white/60 dark:bg-slate-700 border-orange-200/50 dark:border-slate-600 text-slate-800 dark:text-white hover:bg-orange-50/50 dark:hover:bg-slate-600 text-xs rounded-full px-3 h-8 min-w-[150px] transition-all duration-300"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-xs">⚡</span>
                          <SelectValue />
                        </div>
                      </SelectTrigger>
                      <SelectContent className="bg-white/95 dark:bg-slate-800 z-30 border-orange-200/50 dark:border-slate-600 rounded-xl shadow-xl">
                        {availableChatModels.map((m) => (
                          <SelectItem
                            key={m.id}
                            value={m.id}
                            className="text-slate-800 dark:text-white hover:bg-orange-50/50 dark:hover:bg-slate-700 rounded-lg transition-colors duration-200"
                          >
                            <div className="flex flex-col items-start">
                              <div className="font-medium">{m.name}</div>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </PromptInputTools>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <div className="flex flex-col items-end gap-2">
                    <PromptInputSubmit
                      status={status === 'streaming' ? 'streaming' : status}
                      disabled={!canSubmit}
                      aria-label="Отправить сообщение"
                    />
                  </div>
                </PromptInputFooter>
              </PromptInput>
            </TooltipProvider>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
