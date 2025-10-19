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
import { ArrowDown, Brain, Link, Mic } from 'lucide-react';
import { Button } from './ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { LiquidMetal, PulsingBorder } from '@paper-design/shaders-react';
import { cn } from '@/lib/utils';
import type { UIMessage } from '@/lib/types/messages';
import type { UseChatHelpers } from '@ai-sdk/react';
import type { VisibilityType } from './visibility-selector';
import { useEffect, useState } from 'react';

interface MultimodalInputV2Props {
  chatId: string;
  input: string;
  setInput: (input: string) => void;
  status: UseChatHelpers<any>['status'];
  stop: () => void;
  attachments: Array<{ url: string; name: string; contentType: string }>;
  setAttachments: (
    attachments: Array<{ url: string; name: string; contentType: string }>,
  ) => void;
  messages: Array<UIMessage>;
  setMessages: (updater: any) => void;
  sendMessage: (message: UIMessage) => void;
  className?: string;
  selectedVisibilityType: VisibilityType;
  roomId?: string;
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
}: MultimodalInputV2Props) {
  const [isDragging, setIsDragging] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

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

  const handleSubmit = (message: PromptInputMessage) => {
    const text = message.text || '';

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

    sendMessage(uiMessage);
    setInput('');
    setAttachments([]);
  };

  return (
    <div className="w-full max-w-4xl relative">
      <div className="flex flex-row items-center mb-2">
        {/* Shader Circle - Aurora Theme */}
        <motion.div
          id="circle-ball"
          className="relative flex items-center justify-center z-10"
          animate={{
            y: isFocused ? 50 : 0,
            opacity: isFocused ? 0 : 100,
            filter: isFocused ? 'blur(4px)' : 'blur(0px)',
            rotation: isFocused ? 180 : 0,
          }}
          transition={{
            duration: 0.5,
            type: 'spring',
            stiffness: 200,
            damping: 20,
          }}
        >
          <div className="z-10 absolute bg-white/20 h-11 w-11 rounded-full backdrop-blur-[3px] border border-orange-200/30">
            <div className="h-[2px] w-[2px] bg-orange-400 rounded-full absolute top-4 left-4 blur-[1px]" />
            <div className="h-[2px] w-[2px] bg-pink-400 rounded-full absolute top-3 left-7 blur-[0.8px]" />
            <div className="h-[2px] w-[2px] bg-violet-400 rounded-full absolute top-8 left-2 blur-[1px]" />
            <div className="h-[2px] w-[2px] bg-cyan-400 rounded-full absolute top-5 left-9 blur-[0.8px]" />
            <div className="h-[2px] w-[2px] bg-teal-400 rounded-full absolute top-7 left-7 blur-[1px]" />
          </div>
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
      </div>

      <div className="relative">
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
            colorBack="hsl(0, 0%, 0%)"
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

        <motion.div
          className="relative bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm rounded-2xl p-4 z-10  shadow-lg"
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
                'min-h-[80px] resize-none bg-transparent border-none text-white text-base placeholder:text-zinc-500 focus:ring-0 focus:outline-none focus-visible:ring-0 focus-visible:outline-none [&:focus]:ring-0 [&:focus]:outline-none [&:focus-visible]:ring-0 [&:focus-visible]:outline-none',
                isDragging && 'ring-2 ring-blue-400/50',
                className,
              )}
            >
              <PromptInputBody>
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
                  className="min-h-[28px] max-h-[calc(75dvh)] resize-none border-0 bg-transparent px-4 py-3 text-base focus-visible:ring-0 focus-visible:ring-offset-0 placeholder:text-muted-foreground/70"
                />
              </PromptInputBody>
              <PromptInputFooter className="flex items-center justify-between p-3">
                <PromptInputTools className="flex items-center gap-2">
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
                    <Select defaultValue="avrora">
                      <SelectTrigger className="bg-white/60 dark:bg-slate-700 border-orange-200/50 dark:border-slate-600 text-slate-800 dark:text-white hover:bg-orange-50/50 dark:hover:bg-slate-600 text-xs rounded-full px-3 h-8 min-w-[150px] transition-all duration-300">
                        <div className="flex items-center gap-2">
                          <span className="text-xs">⚡</span>
                          <SelectValue />
                        </div>
                      </SelectTrigger>
                      <SelectContent className="bg-white/95 dark:bg-slate-800 z-30 border-orange-200/50 dark:border-slate-600 rounded-xl shadow-xl">
                        <SelectItem
                          value="ingria-pro"
                          className="text-slate-800 dark:text-white hover:bg-orange-50/50 dark:hover:bg-slate-700 rounded-lg transition-colors duration-200"
                        >
                          Ingria Pro
                        </SelectItem>
                        <SelectItem
                          value="avrora"
                          className="text-slate-800 dark:text-white hover:bg-orange-50/50 dark:hover:bg-slate-700 rounded-lg transition-colors duration-200"
                        >
                          Avrora
                        </SelectItem>
                        <SelectItem
                          value="kristina"
                          className="text-slate-800 dark:text-white hover:bg-orange-50/50 dark:hover:bg-slate-700 rounded-lg transition-colors duration-200"
                        >
                          Kristina
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </PromptInputTools>

                <PromptInputSubmit
                  status={status === 'streaming' ? 'streaming' : 'ready'}
                  disabled={!input.trim()}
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
