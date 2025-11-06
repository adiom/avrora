'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import type {
  MessageAuthor,
  MessageContent,
  MessageMeta,
} from '@/lib/types/messages';
import {
  ExternalLink,
  FolderPlus,
  FileText,
  Calendar,
  Hash,
} from 'lucide-react';

export type {
  MessageAuthor,
  MessageContent,
  MessageMeta,
} from '@/lib/types/messages';

export interface MessageBlockProps {
  author: MessageAuthor;
  content: MessageContent;
  uuid: string;
  meta: MessageMeta;
  onAddToRoom?: () => void;
  onMove?: () => void;
  onCopyLink?: () => void;
  className?: string;
}

export function MessageBlock({
  author,
  content,
  uuid,
  meta,
  onAddToRoom,
  onMove,
  onCopyLink,
  className,
}: MessageBlockProps) {
  const [isFlipped, setIsFlipped] = useState(false);

  const formattedTime =
    typeof meta.timestamp === 'string'
      ? meta.timestamp
      : new Date(meta.timestamp).toLocaleString('ru-RU');

  const messageText =
    content.text ||
    content.parts?.find((p: any) => p.type === 'text')?.text ||
    '';

  return (
    <div className={cn('perspective-1000 w-full max-w-2xl mx-auto', className)}>
      <motion.div
        animate={{ rotateY: isFlipped ? 180 : 0 }}
        transition={{ duration: 0.6 }}
        style={{ transformStyle: 'preserve-3d' }}
        className="relative w-full h-full"
      >
        {/* Лицевая сторона */}
        <motion.div
          className={cn('backface-hidden w-full', isFlipped && 'hidden')}
          style={{ backfaceVisibility: 'hidden' }}
        >
          <Card className="cursor-pointer" onClick={() => setIsFlipped(true)}>
            <CardHeader className="flex flex-row items-center gap-3 pb-3">
              <Avatar>
                <AvatarImage src={author.avatar} />
                <AvatarFallback>
                  {author.name
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1">
                <div className="font-semibold">{author.name}</div>
                <Badge variant="outline" className="mt-1">
                  {author.role === 'user' ? 'Пользователь' : 'Ассистент'}
                </Badge>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  if (onCopyLink) {
                    onCopyLink();
                  } else {
                    navigator.clipboard.writeText(uuid);
                  }
                }}
              >
                <Hash className="h-4 w-4" />
              </Button>
            </CardHeader>

            <Separator />

            <CardContent className="pt-4">
              <div className="prose prose-sm max-w-none">
                {messageText ? (
                  <p className="whitespace-pre-wrap">{messageText}</p>
                ) : (
                  <p className="text-muted-foreground">
                    Нет текстового содержимого
                  </p>
                )}
              </div>

              {/* Attachments */}
              {content.attachments && content.attachments.length > 0 && (
                <div className="mt-4 space-y-2">
                  {content.attachments.map((attachment: any, idx: number) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2 p-2 border rounded-lg"
                    >
                      <FileText className="h-4 w-4" />
                      <span className="text-sm">{attachment.name}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Tool Calls */}
              {content.toolCalls && content.toolCalls.length > 0 && (
                <div className="mt-4 space-y-2">
                  {content.toolCalls.map((tool: any, idx: number) => (
                    <Badge key={idx} variant="secondary">
                      {tool.name}
                    </Badge>
                  ))}
                </div>
              )}
            </CardContent>

            <CardFooter className="justify-between text-xs text-muted-foreground">
              <div className="flex items-center gap-2">
                <Calendar className="h-3 w-3" />
                {formattedTime}
              </div>
              <Button variant="ghost" size="sm" asChild>
                <ExternalLink className="h-3 w-3" />
              </Button>
            </CardFooter>
          </Card>
        </motion.div>

        {/* Обратная сторона */}
        <motion.div
          className={cn(
            'backface-hidden w-full rotate-y-180',
            !isFlipped && 'hidden',
          )}
          style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
        >
          <Card className="cursor-pointer" onClick={() => setIsFlipped(false)}>
            <CardHeader>
              <div className="font-semibold mb-4">Мета-данные</div>
            </CardHeader>

            <Separator />

            <CardContent className="space-y-3 pt-4">
              <div>
                <div className="text-xs text-muted-foreground mb-1">UUID</div>
                <code className="text-xs bg-muted px-2 py-1 rounded">
                  {uuid}
                </code>
              </div>

              <div>
                <div className="text-xs text-muted-foreground mb-1">Время</div>
                <div className="text-sm">{formattedTime}</div>
              </div>

              {meta.chatId && (
                <div>
                  <div className="text-xs text-muted-foreground mb-1">
                    ID чата
                  </div>
                  <code className="text-xs bg-muted px-2 py-1 rounded">
                    {meta.chatId}
                  </code>
                </div>
              )}

              {meta.analytics?.usage && (
                <div>
                  <div className="text-xs text-muted-foreground mb-1">
                    Использование
                  </div>
                  <div className="text-sm space-y-1">
                    {meta.analytics.usage.inputTokens && (
                      <div>
                        Input: {meta.analytics.usage.inputTokens} токенов
                      </div>
                    )}
                    {meta.analytics.usage.outputTokens && (
                      <div>
                        Output: {meta.analytics.usage.outputTokens} токенов
                      </div>
                    )}
                    {meta.analytics.usage.totalTokens && (
                      <div>
                        Всего: {meta.analytics.usage.totalTokens} токенов
                      </div>
                    )}
                  </div>
                </div>
              )}

              {meta.customDomain && (
                <div>
                  <div className="text-xs text-muted-foreground mb-1">
                    Кастомный домен
                  </div>
                  <a
                    href={`https://${meta.customDomain}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-blue-600 hover:underline"
                  >
                    {meta.customDomain}
                  </a>
                </div>
              )}
            </CardContent>

            <CardFooter className="justify-end">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsFlipped(false)}
              >
                Вернуться
              </Button>
            </CardFooter>
          </Card>
        </motion.div>
      </motion.div>

      {/* Панель действий */}
      <div className="mt-4 flex gap-2 justify-center">
        {onAddToRoom && (
          <Button variant="outline" onClick={onAddToRoom}>
            <FolderPlus className="h-4 w-4 mr-2" />
            Добавить в комнату
          </Button>
        )}
        {onMove && (
          <Button variant="outline" onClick={onMove}>
            Переместить
          </Button>
        )}
      </div>
    </div>
  );
}
