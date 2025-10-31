'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { MessagePortal } from '@/components/message-portal';
import type { MessageAuthor, MessageContent, MessageMeta } from '@/lib/types/messages';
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

// Простая функция уведомлений (вместо toast)
function notify(type: 'success' | 'error' | 'info', message: string) {
  // Здесь позже можно подключить глобальный UI
  console.log(`[${type}] ${message}`);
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
  const [shareUrl, setShareUrl] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setShareUrl(`${window.location.origin}/avrora/message/${uuid}`);
    }
  }, [uuid]);

  const handleAction = async (action: string, data?: any) => {
    switch (action) {
      case 'copy': {
        if (shareUrl) navigator.clipboard.writeText(shareUrl);
        notify('success', 'Скопировано в буфер обмена');
        break;
      }
      case 'copy-link': {
        if (shareUrl) navigator.clipboard.writeText(shareUrl);
        notify('success', 'Ссылка скопирована');
        break;
      }
      case 'share': {
        if (navigator.share && shareUrl) {
          try {
            await navigator.share({
              title: 'Сообщение от ' + author.name,
              text: content.text || 'Посмотрите это сообщение',
              url: shareUrl,
            });
          } catch (_) {
            setShowShareDialog(true);
          }
        } else {
          setShowShareDialog(true);
        }
        break;
      }
      case 'pin': {
        if (!userId) {
          notify('error', 'Необходимо авторизоваться');
          return;
        }
        notify('info', 'Закрепление в разработке');
        break;
      }
      case 'fork': {
        if (!userId) {
          notify('error', 'Необходимо авторизоваться');
          return;
        }
        notify('info', 'Форк сообщения в разработке');
        break;
      }
      case 'add-to-room': {
        if (!userId) {
          notify('error', 'Необходимо авторизоваться');
          return;
        }
        setShowRoomDialog(true);
        loadAvailableRooms();
        break;
      }
      default: {
        console.log('Unknown action:', action, data);
      }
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
      notify('error', 'Не удалось загрузить список комнат');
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
        notify('success', 'Добавлено в комнату');
        setShowRoomDialog(false);
        router.refresh();
      } else {
        notify('error', 'Не удалось добавить в комнату');
      }
    } catch (error) {
      notify('error', 'Ошибка при добавлении в комнату');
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
                {shareUrl || '...'}
              </code>
            </div>
            <Button
              disabled={!shareUrl}
              onClick={() => {
                if (shareUrl) {
                  navigator.clipboard.writeText(shareUrl);
                  notify('success', 'Ссылка скопирована');
                  setShowShareDialog(false);
                }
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