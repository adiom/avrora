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
import { AnimatePresence, motion } from 'framer-motion';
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
              className="rounded-full"
              size="icon"
              variant="outline"
              onClick={(event) => {
                event.preventDefault();
                scrollToBottom();
              }}
            >
              <ArrowDown />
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
          'relative w-full rounded-2xl border border-input bg-background shadow-sm',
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
            className="min-h-[24px] max-h-[calc(75dvh)] resize-none border-0 bg-transparent px-3 py-2 text-base focus-visible:ring-0 focus-visible:ring-offset-0"
          />
        </PromptInputBody>
        <PromptInputFooter className="flex items-center justify-between p-2">
          <PromptInputTools className="flex items-center gap-1">
            <PromptInputActionMenu>
              <PromptInputActionMenuTrigger className="h-8 w-8 rounded-md hover:bg-muted" />
              <PromptInputActionMenuContent>
                <PromptInputActionAddAttachments />
              </PromptInputActionMenuContent>
            </PromptInputActionMenu>
            <PromptInputSpeechButton
              onTranscriptionChange={setInput}
              className="h-8 w-8 rounded-md hover:bg-muted"
            />
          </PromptInputTools>
          <PromptInputSubmit
            status={status === 'streaming' ? 'streaming' : 'ready'}
            disabled={!input.trim()}
            className="h-8 w-8 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          />
        </PromptInputFooter>
      </PromptInput>
    </div>
  );
}
