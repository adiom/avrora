'use client';

// no direct UseChatHelpers typing here to avoid generics issues in v5
import { useEffect } from 'react';
import { useChat } from '@ai-sdk/react';
import type { ChatMessage } from '@/lib/types/index';

export type UseAutoResumeParams = {
  autoResume: boolean;
  initialMessages: ChatMessage[];
  resumeStream: () => void;
  setMessages: (updater: any) => void;
  chatId: string;
};

export function useAutoResume({
  autoResume,
  initialMessages,
  resumeStream,
  setMessages,
  chatId,
}: UseAutoResumeParams) {
  const { data: dataStream } = useChat({ id: chatId });

  useEffect(() => {
    if (!autoResume) {
      return;
    }

    const mostRecentMessage = initialMessages.at(-1);

    if (mostRecentMessage?.role === 'user') {
      resumeStream();
    }

    // we intentionally run this once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoResume, initialMessages.at, resumeStream]);

  useEffect(() => {
    if (!dataStream) {
      return;
    }
    if (dataStream.length === 0) {
      return;
    }

    const dataPart = (dataStream as any[])[0] as any;

    if (dataPart && (dataPart as any).type === 'data-appendMessage') {
      const message = JSON.parse((dataPart as any).data);
      setMessages([...initialMessages, message]);
    }
  }, [dataStream, initialMessages, setMessages]);
}
