'use client';

import { MessageBlock } from '@/components/message-block';
import type { MessageAuthor, MessageContent, MessageMeta } from '@/lib/types/messages';

interface MessageClientProps {
  author: MessageAuthor;
  content: MessageContent;
  uuid: string;
  meta: MessageMeta;
}

export function MessageClient({ author, content, uuid, meta }: MessageClientProps) {
  return (
    <MessageBlock
      author={author}
      content={content}
      uuid={uuid}
      meta={meta}
      onAddToRoom={() => {
        console.log('Add to room:', uuid);
      }}
      onMove={() => {
        console.log('Move message:', uuid);
      }}
    />
  );
}

