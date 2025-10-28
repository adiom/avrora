'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { MessageBlock } from '@/components/message-block';
import type { MessageAuthor, MessageContent, MessageMeta } from '@/lib/types/messages';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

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
  const router = useRouter();
  const [showRoomDialog, setShowRoomDialog] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleAddToRoom = async () => {
    if (!userId) {
      toast.error('Необходимо авторизоваться');
      return;
    }
    
    setShowRoomDialog(true);
    // TODO: Показать список комнат и добавить
  };

  const handleMove = async () => {
    if (!userId) {
      toast.error('Необходимо авторизоваться');
      return;
    }
    
    // TODO: реализовать перемещение между контекстами
    toast.info('Функция перемещения в разработке');
  };

  const handleCopyLink = () => {
    const url = `${window.location.origin}/avrora/message/${uuid}`;
    navigator.clipboard.writeText(url);
    toast.success('Ссылка скопирована');
  };

  return (
    <>
      <MessageBlock
        author={author}
        content={content}
        uuid={uuid}
        meta={meta}
        onAddToRoom={handleAddToRoom}
        onMove={handleMove}
        onCopyLink={handleCopyLink}
      />

      <Dialog open={showRoomDialog} onOpenChange={setShowRoomDialog}>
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

