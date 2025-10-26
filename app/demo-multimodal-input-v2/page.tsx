'use client';

import { useState } from 'react';
import { MultimodalInputV2 } from '@/components/multimodal-input-v2';
import type { UIMessage } from '@/lib/types/messages';
import type { UseChatHelpers } from '@ai-sdk/react';
import { DEFAULT_CHAT_MODEL } from '@/lib/ai/models';

export default function DemoMultimodalInputV2Page() {
  const [input, setInput] = useState<string>('');
  const [attachments, setAttachments] = useState<
    Array<{ url: string; name: string; contentType: string }>
  >([]);
  const [messages, setMessages] = useState<Array<UIMessage>>([]);
  const [selectedModelId, setSelectedModelId] = useState(DEFAULT_CHAT_MODEL);
  const readyStatus: UseChatHelpers<UIMessage>['status'] =
    'idle' as UseChatHelpers<UIMessage>['status'];

  const handleSendMessage: UseChatHelpers<UIMessage>['sendMessage'] = async (
    message,
  ) => {
    if (!message) {
      return;
    }

    const normalized: UIMessage = (
      'parts' in message
        ? message
        : {
            id: message.id ?? crypto.randomUUID(),
            role: message.role ?? 'user',
            parts: Array.isArray(message.parts)
              ? message.parts
              : message.text
                ? [{ type: 'text', text: message.text }]
                : [],
          }
    ) as UIMessage;

    setMessages((prev) => [...prev, normalized]);
  };

  const handleSetMessages: UseChatHelpers<UIMessage>['setMessages'] = (
    updater,
  ) => {
    setMessages((prev) =>
      typeof updater === 'function' ? updater(prev) : updater,
    );
  };

  return (
    <div className="flex w-full justify-center py-10">
      <MultimodalInputV2
        attachments={attachments}
        chatId="demo-chat"
        input={input}
        messages={messages}
        selectedVisibilityType="private"
        sendMessage={handleSendMessage}
        setAttachments={setAttachments}
        setInput={setInput}
        setMessages={handleSetMessages}
        status={readyStatus}
        stop={async () => {}}
        selectedModelId={selectedModelId}
        setSelectedModelId={setSelectedModelId}
        session={{
          user: {
            id: 'demo-user',
            type: 'premium',
            email: 'demo@example.com',
            name: 'Demo User',
          },
        } as any}
      />
    </div>
  );
}
