'use client';

import {
  PromptInput,
  PromptInputBody,
  PromptInputTextarea,
  PromptInputFooter,
  PromptInputTools,
  PromptInputSubmit,
  PromptInputActionMenu,
  PromptInputActionMenuTrigger,
  PromptInputActionMenuContent,
  PromptInputActionAddAttachments,
  PromptInputAttachments,
  PromptInputAttachment,
  PromptInputSpeechButton,
  type PromptInputMessage,
} from '@/components/ai-elements/prompt-input';
import { AnimatePresence, motion } from 'motion/react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import dynamic from 'next/dynamic';

const LiquidMetal = dynamic(
  () =>
    import('@paper-design/shaders-react').then((mod) => ({
      default: mod.LiquidMetal,
    })),
  { ssr: false },
);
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
import { useEffect, useState, useMemo } from 'react';
import { chatModels } from '@/lib/ai/models';
import { entitlementsByUserType } from '@/lib/ai/entitlements';
import type { Session } from 'next-auth';

interface MultimodalInputV2Props {
  chatId: string;
  input: string;
  setInput: (input: string) => void;
  status: UseChatHelpers<UIMessage>['status'];
  stop: UseChatHelpers<UIMessage>['stop'];
  attachments: Array<{ url: string; name: string; contentType: string }>;
  setAttachments: (
    attachments: Array<{ url: string; name: string; contentType: string }>,
  ) => void;
  messages: Array<UIMessage>;
  setMessages: UseChatHelpers<UIMessage>['setMessages'];
  sendMessage: UseChatHelpers<UIMessage>['sendMessage'];
  className?: string;
  selectedVisibilityType: VisibilityType;
  roomId?: string;
  selectedModelId: string;
  setSelectedModelId: (modelId: string) => void;
  session: Session;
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
}: MultimodalInputV2Props) {
  const [isDragging, setIsDragging] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const userType = session?.user?.type || 'guest';
  const { availableChatModelIds } = entitlementsByUserType[userType];

  const availableChatModels = useMemo(
    () => chatModels.filter((chatModel) =>
      availableChatModelIds.includes(chatModel.id),
    ),
    [availableChatModelIds],
  );

  const handleModelSelect = (modelId: string) => {
    console.log('Select onChange:', { oldValue: selectedModelId, newValue: modelId });
    setSelectedModelId(modelId);
    
 
  };

  useEffect(() => {
    const handleDragOver = (e: DragEvent) => {
      if (e.dataTransfer?.types?.includes('Files')) {
        setIsDragging(true);
      }
    };

    const handleDragLeave = (e: DragEvent) => {
      // Проверяем, что мы действительно покидаем область документа
      if (!e.relatedTarget || !(e.relatedTarget as Element).closest('body')) {
        setIsDragging(false);
      }
    };

    const handleDrop = () => {
      setIsDragging(false);
    };

    document.addEventListener('dragover', handleDragOver);
    document.addEventListener('dragleave', handleDragLeave);
    document.addEventListener('drop', handleDrop);

    return () => {
      document.removeEventListener('dragover', handleDragOver);
      document.removeEventListener('dragleave', handleDragLeave);
      document.removeEventListener('drop', handleDrop);
    };
  }, []);

  // Сбрасываем локальное состояние отправки когда статус изменяется
  useEffect(() => {
    if (status === 'streaming') {
      // Очищаем поле только когда начинается стриминг ответа (сообщение принято)
      setInput('');
      setAttachments([]);
      setIsSubmitting(false);
    } else if (status === 'error' || status === 'ready') {
      setIsSubmitting(false);
    }
  }, [status]);

  const handleSubmit = (message: PromptInputMessage) => {
    console.log('🚀 handleSubmit called with message:', message);

    const text = message.text || '';

    if (!text.trim() && attachments.length === 0) {
      console.warn('❌ No text or attachments to send');
      return;
    }

    // Устанавливаем состояние отправки
    setIsSubmitting(true);

    // Конвертируем в новый формат v5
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

    // Передаем выбранную модель в sendMessage
    console.log('📤 Sending message with model:', selectedModelId, 'attachments:', attachments);
    try {
      sendMessage(uiMessage, {
        body: {
          selectedChatModel: selectedModelId,
        },
      });
      console.log('✅ Message sent successfully');
      // Не очищаем поле здесь - очищаем в useEffect когда статус изменится
    } catch (error) {
      console.error('❌ Error sending message:', error);
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-fit max-w-4xl relative mx-auto">
      <div className="relative">
        {/* Background animations around input field */}
        <motion.div
          className="absolute w-full h-full z-0 flex items-center justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: isFocused ? 1 : 0 }}
          transition={{
            duration: 0.8,
          }}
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
              'hsl(25, 95%, 53%)', // Orange Aurora
              'hsl(330, 81%, 60%)', // Pink Aurora
              'hsl(280, 100%, 70%)', // Violet Aurora
              'hsl(200, 100%, 50%)', // Cyan Aurora
              'hsl(180, 100%, 40%)', // Teal Aurora
            ]}
          />
        </motion.div>

        {/* LiquidMetal animations positioned around input field */}
        <motion.div
          id="circle-ball"
          className="absolute -top-6 -left-6 z-5"
          animate={{
            y: 0,
            opacity: isFocused ? 0 : 0.7,
            filter: isFocused ? 'blur(4px)' : 'blur(0px)',
            rotation: isFocused ? 180 : 0,
            x: [0, 20, -20, 0], // Плавное движение по горизонтали
          }}
          transition={{
            duration: 0.5,
            type: 'spring',
            stiffness: 200,
            damping: 20,
            x: {
              duration: 8, // Медленное движение 8 секунд
              repeat: Infinity,
              ease: 'easeInOut',
            },
          }}
        >
          <LiquidMetal
            style={{
              height: 80,
              width: 80,
              filter: 'blur(14px)',
              position: 'absolute',
            }}
            colorBack="hsl(0, 0%, 0%, 0)"
            colorTint="hsl(25, 95%, 53%)" // Orange Aurora
            repetition={4}
            softness={0.5}
            shiftRed={0.3}
            shiftBlue={0.3}
            distortion={0.1}
            contour={1}
            shape="circle"
            offsetX={0}
            offsetY={0}
            scale={0.58}
            rotation={50}
            speed={5}
          />
          <LiquidMetal
            style={{ height: 80, width: 80 }}
            colorBack="hsl(0, 0%, 0%, 0)"
            colorTint="hsl(25, 95%, 53%)" // Orange Aurora
            repetition={4}
            softness={0.5}
            shiftRed={0.3}
            shiftBlue={0.3}
            distortion={0.1}
            contour={1}
            shape="circle"
            offsetX={0}
            offsetY={0}
            scale={0.58}
            rotation={50}
            speed={5}
          />
        </motion.div>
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
            <AnimatePresence></AnimatePresence>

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
                  {(attachment) => <PromptInputAttachment data={attachment} />}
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
                  <PromptInputActionMenu>
                    <PromptInputActionMenuTrigger className="h-9 w-9 rounded-lg hover:bg-orange-100/50 dark:hover:bg-slate-700/50 transition-colors duration-200" />
                    <PromptInputActionMenuContent>
                      <PromptInputActionAddAttachments />
                    </PromptInputActionMenuContent>
                  </PromptInputActionMenu>
                  <PromptInputSpeechButton
                    onTranscriptionChange={setInput}
                    className="h-9 w-9 rounded-lg hover:bg-orange-100/50 dark:hover:bg-slate-700/50 transition-colors duration-200"
                  />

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
                              <div className="font-medium">{chatModel.name}</div>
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

                <PromptInputSubmit
                  status={
                    status === 'streaming' ? 'streaming' :
                    status === 'submitted' || isSubmitting ? 'submitted' :
                    'ready'
                  }
                  disabled={!input.trim() && attachments.length === 0}
                  className="h-9 w-9 rounded-full bg-gradient-to-r from-orange-400 via-pink-400 to-violet-400 hover:from-orange-500 hover:via-pink-500 hover:to-violet-500 text-white shadow-lg hover:shadow-xl disabled:opacity-50 transition-all duration-300"
                />
              </PromptInputFooter>
            </PromptInput>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
