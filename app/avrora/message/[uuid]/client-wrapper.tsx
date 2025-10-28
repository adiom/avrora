'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { MessagePortal } from '@/components/message-portal';
import type { MessageAuthor, MessageContent, MessageMeta } from '@/lib/types/messages';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

interface MessagePortalWrapperProps {
  author: MessageAuthor;
  content: MessageContent;
  uuid: string;
  meta: MessageMeta;
  userId?: string;
}

export function MessagePortalWrapper({
  author,
  content,
  uuid,
  meta,
  userId,
}: MessagePortalWrapperProps) {
  const router = useRouter();
  const [showShareDialog, setShowShareDialog] = useState(false);
  const [showRoomDialog, setShowRoomDialog] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleAction = async (action: string, data?: any) => {
    switch (action) {
      case 'copy':
        toast.success('Скопировано в буфер обмена');
        break;
        
      case 'copy-link':
        toast.success('Ссылка скопирована');
        break;
        
      case 'share':
        if (navigator.share) {
          try {
            await navigator.share({
              title: 'Сообщение от ' + author.name,
              text: content.text || 'Посмотрите это сообщение',
              url: `${window.location.origin}/avrora/message/${uuid}`,
            });
          } catch (err) {
            setShowShareDialog(true);
          }
        } else {
          setShowShareDialog(true);
        }
        break;
        
      case 'pin':
        if (!userId) {
          toast.error('Необходимо авторизоваться');
          return;
        }
        toast.info('Закрепление в разработке');
        break;
        
      case 'fork':
        if (!userId) {
          toast.error('Необходимо авторизоваться');
          return;
        }
        // Создать копию в новом чате
        toast.info('Форк сообщения в разработке');
        break;
        
      case 'add-to-room':
        if (!userId) {
          toast.error('Необходимо авторизоваться');
          return;
        }
        setShowRoomDialog(true);
        loadAvailableRooms();
        break;
        
      default:
        console.log('Unknown action:', action, data);
    }
  };

  const loadAvailableRooms = async () => {
    try {
      setIsLoading(true);
      const response = await fetch(`/api/messages/${uuid}/available-rooms`);
      if (response.ok) {
        const rooms = await response.json();
        // TODO: показать список комнат
        console.log('Available rooms:', rooms);
      }
    } catch (error) {
      toast.error('Не удалось загрузить список комнат');
    } finally {
      setIsLoading(false);
    }
  };

  const addToRoom = async (roomId: string) => {
    try {
      const response = await fetch(`/api/messages/${uuid}/rooms`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId }),
      });
      
      if (response.ok) {
        toast.success('Добавлено в комнату');
        setShowRoomDialog(false);
        router.refresh();
      } else {
        toast.error('Не удалось добавить в комнату');
      }
    } catch (error) {
      toast.error('Ошибка при добавлении в комнату');
    }
  };

  return (
    <>
      <MessagePortal
        author={author}
        content={content}
        uuid={uuid}
        meta={meta}
        onAction={handleAction}
      />

      {/* Share Dialog */}
      <Dialog open={showShareDialog} onOpenChange={setShowShareDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Поделиться сообщением</DialogTitle>
            <DialogDescription>
              Скопируйте ссылку для отправки
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="p-3 bg-gray-100 dark:bg-gray-800 rounded-lg">
              <code className="text-sm break-all">
                {`${window.location.origin}/avrora/message/${uuid}`}
              </code>
            </div>
            <Button
              onClick={() => {
                navigator.clipboard.writeText(
                  `${window.location.origin}/avrora/message/${uuid}`
                );
                toast.success('Ссылка скопирована');
                setShowShareDialog(false);
              }}
              className="w-full"
            >
              Скопировать ссылку
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add to Room Dialog */}
      <Dialog open={showRoomDialog} onOpenChange={setShowRoomDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Добавить в комнату</DialogTitle>
            <DialogDescription>
              Выберите комнату для добавления сообщения
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {isLoading ? (
              <p className="text-muted-foreground">Загрузка комнат...</p>
            ) : (
              <p className="text-muted-foreground">Список комнат появится здесь</p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}