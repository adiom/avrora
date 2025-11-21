'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { MessagePortal } from '@/components/message-portal';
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
import { Button } from '@/components/ui/button';

interface MessagePortalWrapperProps {
  author: MessageAuthor;
  content: MessageContent;
  uuid: string;
  meta: MessageMeta;
  userId?: string;
}

// Простая функция уведомлений (вместо toast)
function notify(_type: 'success' | 'error' | 'info', _message: string) {}

export function MessagePortalWrapper({
  author,
  content,
  uuid,
  meta,
  userId,
}: MessagePortalWrapperProps) {
  const router = useRouter();
  const [showShareDialog, setShowShareDialog] = useState(false);
  const [_showAreaDialog, _setShowAreaDialog] = useState(false);
  const [_isLoading, setIsLoading] = useState(false);
  const [shareUrl, setShareUrl] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setShareUrl(`${window.location.origin}/avrora/message/${uuid}`);
    }
  }, [uuid]);

  const handleAction = async (action: string, _data?: any) => {
    switch (action) {
      case 'copy': {
        if (shareUrl) {
          navigator.clipboard.writeText(shareUrl);
        }
        notify('success', 'Скопировано в буфер обмена');
        break;
      }
      case 'copy-link': {
        if (shareUrl) {
          navigator.clipboard.writeText(shareUrl);
        }
        notify('success', 'Ссылка скопирована');
        break;
      }
      case 'share': {
        if (navigator.share && shareUrl) {
          try {
            await navigator.share({
              title: `Сообщение от ${author.name}`,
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
        // Для публичных сообщений - создать новый чат на основе этого сообщения
        const messageText =
          content.text ||
          content.parts?.find((p: any) => p.type === 'text')?.text ||
          '';

        if (messageText) {
          // Копируем текст сообщения в буфер
          navigator.clipboard
            .writeText(messageText)
            .then(() => {
              notify(
                'success',
                'Текст сообщения скопирован! Создайте новый чат и вставьте его.',
              );
            })
            .catch(() => {
              notify('error', 'Не удалось скопировать текст');
            });

          // Через 2 секунды предлагаем перейти к созданию чата
          setTimeout(() => {
            if (confirm('Хотите создать новый чат с этим сообщением?')) {
              // Перенаправляем на главную страницу чатов
              router.push('/');
            }
          }, 2000);
        } else {
          notify('info', 'Нечего копировать - сообщение не содержит текста');
        }
        break;
      }

      default: {
      }
    }
  };

  const _loadAvailableAreas = async () => {
    try {
      setIsLoading(true);
      const response = await fetch(`/api/messages/${uuid}/available-areas`);
      if (response.ok) {
        const _areas = await response.json();
      }
    } catch (_error) {
      notify('error', 'Не удалось загрузить список комнат');
    } finally {
      setIsLoading(false);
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
              <code className="text-sm break-all">{shareUrl || '...'}</code>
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
    </>
  );
}
