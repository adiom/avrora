'use client';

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
import { motion } from 'framer-motion';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { TooltipProvider } from '@/components/ui/tooltip';
import {
  DropdownMenuItem,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import dynamic from 'next/dynamic';
import { generateUUID } from '@/lib/utils';


const PulsingBorder = dynamic(
  () =>
    import('@paper-design/shaders-react').then((mod) => ({
      default: mod.PulsingBorder,
    })),
  { ssr: false },
);
import { cn } from '@/lib/utils';
import type { UIMessage } from '@/lib/types/messages';
import type { UseChatHelpers } from '@ai-sdk/react';
import type { VisibilityType } from './visibility-selector';
import React, {
  useState,
  useRef,
  useEffect,
  useCallback,
  useMemo,
} from 'react';
import { chatModels } from '@/lib/ai/models';
import { entitlementsByUserType } from '@/lib/ai/entitlements';
import type { Session } from 'next-auth';
import { useRouter } from 'next/navigation';
import useSWR from 'swr';
import { fetcher } from '@/lib/utils';
import { FolderIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MultimodalInputOrb } from './MultimodalInputOrb';

type RoomSummary = {
  room: {
    id: string;
    name: string;
    icon: string | null;
    color: string | null;
  };
  itemsCount: number;
};

interface MultimodalInputV2Props {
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
  messages: Array<UIMessage>;
  setMessages: UseChatHelpers<UIMessage>['setMessages'];
  sendMessage: UseChatHelpers<UIMessage>['sendMessage'];
  className?: string;
  selectedVisibilityType: VisibilityType;
  roomId?: string;
  selectedModelId: string;
  setSelectedModelId: (modelId: string) => void;
  session: Session;
  isHomePage?: boolean;
  onRoomChange?: (roomId: string | undefined) => void;
}

export function MultimodalInputV2({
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
  selectedVisibilityType,
  roomId,
  selectedModelId,
  setSelectedModelId,
  session,
  isHomePage = false,
  onRoomChange,
}: MultimodalInputV2Props) {
  const router = useRouter();
  const [isDragging, setIsDragging] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [selectedRoomId, setSelectedRoomId] = useState<string | undefined>(
    roomId,
  );
  const userType = session?.user?.type || 'guest';
  const { availableChatModelIds } = entitlementsByUserType[userType];

  const { data: roomsResponse } = useSWR<{ rooms: RoomSummary[] }>(
    '/api/rooms',
    fetcher,
    {
      revalidateOnFocus: false,
    },
  );

  const roomsData = roomsResponse?.rooms ?? [];

  const allowedChatModelIds = useMemo(
    () => new Set(availableChatModelIds),
    [availableChatModelIds],
  );

  const availableChatModels = useMemo(
    () =>
      chatModels.filter((chatModel) => allowedChatModelIds.has(chatModel.id)),
    [allowedChatModelIds],
  );

  const handleModelSelect = useCallback(
    (modelId: string) => {
      setSelectedModelId(modelId);
    },
    [setSelectedModelId],
  );

  const handleRoomSelect = useCallback(
    (newRoomId: string) => {
      const finalRoomId = newRoomId === 'none' ? undefined : newRoomId;
      setSelectedRoomId(finalRoomId);
      onRoomChange?.(finalRoomId);
    },
    [onRoomChange],
  );

  const handleDragOver = useCallback((e: DragEvent) => {
    if (e.dataTransfer?.types?.includes('Files')) {
      e.preventDefault();
      setIsDragging(true);
    }
  }, []);

  const handleDragLeave = useCallback((e: DragEvent) => {
    if (!e.relatedTarget || !(e.relatedTarget as Element).closest('body')) {
      setIsDragging(false);
    }
  }, []);

  const handleDropGlobal = useCallback((e: DragEvent) => {
    if (e.dataTransfer?.types?.includes('Files')) {
      e.preventDefault();
    }
    setIsDragging(false);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal } as AddEventListenerOptions;

    document.addEventListener('dragover', handleDragOver, options);
    document.addEventListener('dragleave', handleDragLeave, options);
    document.addEventListener('drop', handleDropGlobal, options);

    return () => controller.abort();
  }, [handleDragLeave, handleDragOver, handleDropGlobal]);

  // File upload state & helpers
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadQueue, setUploadQueue] = useState<string[]>([]);

  async function uploadFile(file: File) {
    // generate queueName only on client (doesn't affect SSR)
    const queueNameRef = useRef<{ [key: string]: string }>({});
    let queueName = queueNameRef.current[file.name];
    if (!queueName) {
      queueName = `${file.name}-${Math.random().toString(36).slice(2)}-${Date.now()}`;
      queueNameRef.current[file.name] = queueName;
    }
    console.debug('[uploadFile] start', {
      name: file.name,
      size: file.size,
      type: file.type,
      queueName,
    });
    setUploadQueue((q) => [...q, queueName]);

    try {
      const form = new FormData();
      form.append('file', file);

      console.debug('[uploadFile] POST /api/files/upload (sending FormData)', {
        name: file.name,
      });
      const res = await fetch('/api/files/upload', {
        method: 'POST',
        body: form,
      });

      console.debug('[uploadFile] response status', res.status);
      if (!res.ok) {
        const text = await res.text().catch(() => '<no-body>');
        console.error('[uploadFile] upload failed', {
          status: res.status,
          body: text,
        });
        throw new Error(`Upload failed: ${res.status}`);
      }

      const json = await res.json().catch((e) => {
        console.error('[uploadFile] failed to parse json response', e);
        return null;
      });

      console.debug('[uploadFile] server json', json);

      // Expecting { url, pathname, contentType } from the server
      setAttachments((prev) => [
        ...prev,
        {
          url: json?.url ?? json?.pathname ?? '',
          name: json?.pathname ?? file.name,
          contentType: json?.contentType ?? file.type,
        },
      ]);

      console.info('[uploadFile] finished and attachment added', {
        name: file.name,
        url: json?.url ?? json?.pathname,
      });
    } catch (err) {
      console.error('File upload error', err, { fileName: file.name });
    } finally {
      setUploadQueue((q) => q.filter((n) => n !== queueName));
      console.debug('[uploadFile] removed from uploadQueue', {
        queueName,
        remaining: uploadQueue.length - 1,
      });
    }
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    console.debug('[handleFileChange] files selected', {
      length: files.length,
      names: Array.from(files).map((f) => f.name),
    });

    // Kick off uploads in parallel but keep uploadQueue so UI can block submit
    const promises: Promise<void>[] = [];
    for (let i = 0; i < files.length; i += 1) {
      promises.push(uploadFile(files[i]));
    }

    // clear the input so same file can be selected again later
    e.currentTarget.value = '';

    // optional: await Promise.all(promises);
  }

  // Сбрасываем локальное состояние когда статус изменяется
  useEffect(() => {
    if (status === 'streaming') {
      setInput('');
      setAttachments([]);
    }
  }, [status, setAttachments, setInput]);

  const canSubmit =
    (input.trim().length > 0 || attachments.length > 0) &&
    uploadQueue.length === 0;

  const handleSubmit = useCallback(
    (message: PromptInputMessage) => {
      console.log('🚀 [MultimodalInputV2] handleSubmit called');
      console.log('📝 Raw text:', message.text);
      console.log('🧹 Trimmed text:', message.text?.trim());
      console.log('📎 Attachments:', attachments.length);
      console.log('🏠 Is home page:', isHomePage);

      const rawText = message.text ?? '';
      const trimmedText = rawText.trim();

      if (!trimmedText && attachments.length === 0) {
        console.log('❌ Empty submission - returning early');
        return;
      }

      console.log('✅ Valid submission - proceeding...');
      try {
        // Если на главной странице - всегда создаем новый чат с новым UUID
        if (isHomePage) {
          console.log('🏠 [HOME PAGE] Creating new chat redirect');
          const newChatId = generateUUID();
          const queryText = trimmedText;

          // Формируем URL с текстом запроса
          const urlParams = new URLSearchParams();
          urlParams.set('query', queryText);

          // Добавляем attachments если есть
          const allAttachments = [...attachments];
          if (allAttachments.length > 0) {
            urlParams.set('attachments', JSON.stringify(allAttachments));
          }

          // Добавляем roomId если выбран
          if (selectedRoomId) {
            urlParams.set('roomId', selectedRoomId);
          }

          router.push(`/chat/${newChatId}?${urlParams.toString()}`);
          return;
        }

        // Обычная отправка сообщения для существующего чата
        const fileParts = attachments.map((attachment) => ({
          type: 'file' as const,
          url: attachment.url,
          mediaType: attachment.contentType,
        }));

        const uiMessage: UIMessage = {
          id: generateUUID(),
          role: 'user',
          parts: [{ type: 'text', text: trimmedText }, ...fileParts],
        };

        sendMessage(uiMessage, {
          body: {
            selectedChatModel: selectedModelId,
            roomId: selectedRoomId,
          },
        });
      } catch (error) {
        console.error('Error sending message:', error);
      }
    },
    [
      attachments,
      selectedModelId,
      sendMessage,
      isHomePage,
      router,
      selectedRoomId,
    ],
  );

  return (
    <div className="w-full max-w-4xl relative mx-auto">
      <div className="relative">
        <MultimodalInputOrb isActive={isFocused} />
        {/* Background animations around input field */}
        {isFocused && (
          <motion.div
            className="absolute w-full h-full z-0 flex items-center justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8 }}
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

        {/* LiquidMetal animations positioned around input field */}
        {/* Input Field */}
        <motion.div
          className="relative bg-transparent dark:bg-transparent backdrop-blur-sm rounded-2xl p-4 z-10 shadow-lg"
          animate={{
            borderColor: isFocused ? '#f97316' : '#fed7aa', // Orange-500 : Orange-200
            boxShadow: isFocused
              ? '0 20px 25px -5px rgba(249, 115, 22, 0.1), 0 10px 10px -5px rgba(249, 115, 22, 0.04)'
              : '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
          }}
          transition={{
            duration: 0.6,
            delay: 0.1,
          }}
          style={{
            borderWidth: '1px',
            borderStyle: 'solid',
          }}
        >
          <div className="relative w-full flex flex-col gap-4">
            <TooltipProvider>
              <PromptInput
                onSubmit={handleSubmit}
                globalDrop={true}
                className={cn(
                  'min-h-[80px] resize-none bg-transparent border-0 text-blue-700 text-base placeholder:text-zinc-500 focus:ring-0 focus:outline-none focus-visible:ring-0 focus-visible:outline-none [&:focus]:ring-0 [&:focus]:outline-none [&:focus-visible]:ring-0 [&:focus-visible]:outline-none',
                  isDragging,
                  className,
                )}
              >
                <PromptInputBody className="border-0">
                  {isDragging && (
                    <div className="absolute inset-0 z-10 flex items-center justify-center rounded-3xl bg-blue-500/10 backdrop-blur-sm">
                      <div className="flex items-center gap-2 rounded-lg bg-blue-500/20 px-4 py-2 text-blue-700">
                        <svg
                          className="h-5 w-5"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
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
                  <PromptInputTextarea
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onFocus={() => setIsFocused(true)}
                    onBlur={() => setIsFocused(false)}
                    placeholder="Отправьте сообщение..."
                    className="min-h-[28px] max-h-[calc(75dvh)] resize-none border-0 bg-transparent px-4 py-3 text-base focus-visible:ring-0 focus-visible:ring-offset-0 placeholder:text-muted-foreground/70 focus:border-0 focus:outline-none"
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
                          className="h-9 w-9 rounded-lg hover:bg-orange-100/50 dark:hover:bg-slate-700/50 transition-colors duration-200"
                        >
                          <svg
                            className="h-5 w-5"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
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
                        >
                          <svg
                            className="mr-2 h-4 w-4"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828L18 9.828a4 4 0 10-5.657-5.657L6.343 10.172a6 6 0 108.485 8.485L20 13.657"
                            />
                          </svg>
                          Attach files
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <PromptInputSpeechButton
                      onTranscriptionChange={setInput}
                      className="h-9 w-9 rounded-lg hover:bg-orange-100/50 dark:hover:bg-slate-700/50 transition-colors duration-200"
                    />

                    {/* Room Selector */}
                    <div className="flex items-center">
                      <Select
                        value={selectedRoomId ?? 'none'}
                        onValueChange={handleRoomSelect}
                      >
                        <SelectTrigger className="bg-white/60 dark:bg-slate-700 border-orange-200/50 dark:border-slate-600 text-slate-800 dark:text-white hover:bg-orange-50/50 dark:hover:bg-slate-600 text-xs rounded-full px-3 h-8 min-w-[120px] transition-all duration-300">
                          <div className="flex items-center gap-2">
                            <FolderIcon className="h-3 w-3" />
                            <SelectValue placeholder="Комната" />
                          </div>
                        </SelectTrigger>
                        <SelectContent className="bg-white/95 dark:bg-slate-800 z-30 border-orange-200/50 dark:border-slate-600 rounded-xl shadow-xl">
                          <SelectItem
                            value="none"
                            className="text-slate-800 dark:text-white hover:bg-orange-50/50 dark:hover:bg-slate-700 rounded-lg transition-colors duration-200"
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-muted-foreground">
                                Без комнаты
                              </span>
                            </div>
                          </SelectItem>
                          {roomsData.map(({ room }) => (
                            <SelectItem
                              key={room.id}
                              value={room.id}
                              className="text-slate-800 dark:text-white hover:bg-orange-50/50 dark:hover:bg-slate-700 rounded-lg transition-colors duration-200"
                            >
                              <div className="flex items-center gap-2">
                                {room.icon && <span>{room.icon}</span>}
                                <span>{room.name}</span>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Model Selector */}
                    <div className="flex items-center">
                      <Select
                        value={selectedModelId}
                        onValueChange={handleModelSelect}
                      >
                        <SelectTrigger className="bg-white/60 dark:bg-slate-700 border-orange-200/50 dark:border-slate-600 text-slate-800 dark:text-white hover:bg-orange-50/50 dark:hover:bg-slate-600 text-xs rounded-full px-3 h-8 min-w-[150px] transition-all duration-300">
                          <div className="flex items-center gap-2">
                            <span className="text-xs">⚡</span>
                            <SelectValue />
                          </div>
                        </SelectTrigger>
                        <SelectContent className="bg-white/95 dark:bg-slate-800 z-30 border-orange-200/50 dark:border-slate-600 rounded-xl shadow-xl">
                          {availableChatModels.map((chatModel) => (
                            <SelectItem
                              key={chatModel.id}
                              value={chatModel.id}
                              className="text-slate-800 dark:text-white hover:bg-orange-50/50 dark:hover:bg-slate-700 rounded-lg transition-colors duration-200"
                            >
                              <div className="flex flex-col items-start">
                                <div className="font-medium">
                                  {chatModel.name}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                  {chatModel.description}
                                </div>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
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
