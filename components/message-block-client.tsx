'use client';

import { MessageBlock } from '@/components/message-block';
import type { MessageAuthor, MessageContent, MessageMeta } from '@/lib/types/messages';

interface MessageBlockClientProps {
  author: MessageAuthor;
  content: MessageContent;
  uuid: string;
  meta: MessageMeta;
}

export function MessageBlockClient({
  author,
  content,
  uuid,
  meta,
}: MessageBlockClientProps) {
  const handleAddToRoom = () => {
    console.log('Add to room:', uuid);
    // TODO: реализовать
  };

  const handleMove = () => {
    console.log('Move message:', uuid);
    // TODO: реализовать
  };

  return (
    <MessageBlock
      author={author}
      content={content}
      uuid={uuid}
      meta={meta}
      onAddToRoom={handleAddToRoom}
      onMove={handleMove}
    />
  );
}

