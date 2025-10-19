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
import { SuggestedActions } from './suggested-actions';
import { useScrollToBottom } from '@/hooks/use-scroll-to-bottom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowDown } from 'lucide-react';
import { Button } from './ui/button';
import { cn } from '@/lib/utils';
import type { UIMessage } from '@/lib/types/messages';
import type { UseChatHelpers } from '@ai-sdk/react';
import type { VisibilityType } from './visibility-selector';

interface MultimodalInputProps {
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

export function MultimodalInput({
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
}: MultimodalInputProps) {
  const { isAtBottom, scrollToBottom } = useScrollToBottom();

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
    <div className="relative w-full flex flex-col gap-4">
      <AnimatePresence>
        {!isAtBottom && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
            className="absolute left-1/2 bottom-28 -translate-x-1/2 z-50"
          >
            <Button
              data-testid="scroll-to-bottom-button"
              className="rounded-full h-10 w-10 bg-white/90 backdrop-blur-sm border-orange-200/50 shadow-lg hover:shadow-xl hover:shadow-orange-200/30 hover:bg-white transition-all duration-300"
              size="icon"
              variant="outline"
              onClick={(event) => {
                event.preventDefault();
                scrollToBottom();
              }}
            >
              <ArrowDown className="h-4 w-4" />
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {messages.length === 0 && attachments.length === 0 && (
        <SuggestedActions
          sendMessage={sendMessage}
          chatId={chatId}
          selectedVisibilityType={selectedVisibilityType}
        />
      )}

      <PromptInput
        onSubmit={handleSubmit}
        className={cn(
          'relative w-full rounded-3xl border border-orange-200/50 bg-white/80 backdrop-blur-sm shadow-lg hover:shadow-xl hover:shadow-orange-200/30 focus-within:ring-2 focus-within:ring-orange-400/50 focus-within:border-orange-400/70 transition-all duration-300',
          className,
        )}
      >
        <PromptInputBody>
          <PromptInputAttachments>
            {(attachment) => <PromptInputAttachment data={attachment} />}
          </PromptInputAttachments>
          <PromptInputTextarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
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
          </PromptInputTools>
          <PromptInputSubmit
            status={status === 'streaming' ? 'streaming' : 'ready'}
            disabled={!input.trim()}
            className="h-9 w-9 rounded-full bg-gradient-to-r from-orange-400 via-pink-400 to-violet-400 hover:from-orange-500 hover:via-pink-500 hover:to-violet-500 text-white shadow-lg hover:shadow-xl disabled:opacity-50 transition-all duration-300"
          />
        </PromptInputFooter>
      </PromptInput>
    </div>
  );
}
