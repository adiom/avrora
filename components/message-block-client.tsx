'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { MessageBlock } from '@/components/message-block';
import type {
  MessageAuthor,
  MessageContent,
  MessageMeta,
} from '@/lib/types/messages';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface MessageBlockClientProps {
  author: MessageAuthor;
  content: MessageContent;
  uuid: string;
  meta: MessageMeta;
  userId?: string;
}

export function MessageBlockClient({
  author,
  content,
  uuid,
  meta,
  userId,
}: MessageBlockClientProps) {
  const _router = useRouter();
  const [showAreaDialog, setShowAreaDialog] = useState(false);
  const [_isLoading, _setIsLoading] = useState(false);

  const handleAddToArea = async () => {
    if (!userId) {
      return;
    }

    setShowAreaDialog(true);
    // TODO: Показать список комнат и добавить
  };

  const handleMove = async () => {
    if (!userId) {
      return;
    }
  };

  const handleCopyLink = () => {
    const url = `${window.location.origin}/avrora/message/${uuid}`;
    navigator.clipboard.writeText(url);
  };

  return (
    <>
      <MessageBlock
        author={author}
        content={content}
        uuid={uuid}
        meta={meta}
        onAddToArea={handleAddToArea}
        onMove={handleMove}
        onCopyLink={handleCopyLink}
      />

      <Dialog open={showAreaDialog} onOpenChange={setShowAreaDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Добавить в комнату</DialogTitle>
            <DialogDescription>
              Выберите комнату для добавления сообщения
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {/* TODO: Загрузить список комнат */}
            <p className="text-muted-foreground">Загрузка комнат...</p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
