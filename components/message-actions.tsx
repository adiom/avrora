import type { UseChatHelpers } from '@ai-sdk/react';
import { memo } from 'react';
import equal from 'fast-deep-equal';
import type { UIMessage } from '@/lib/types/messages';
// import { useSWRConfig } from 'swr'; // Голосование отключено
import { useCopyToClipboard } from 'usehooks-ts';

import type { Vote } from '@/lib/db/schema';

import { CopyIcon, ShareIcon, HomeIcon, PenIcon } from './icons';
import { Button } from './ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from './ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';
import { generateUUID } from '@/lib/utils';

export function PureMessageActions({
  chatId,
  message,
  vote,
  isLoading,
  onSaveToRoom,
  setMessages,
}: {
  chatId: string;
  message: UIMessage;
  vote: Vote | undefined;
  isLoading: boolean;
  onSaveToRoom?: () => void;
  setMessages?: UseChatHelpers<UIMessage>['setMessages'];
}) {
  // const { mutate } = useSWRConfig(); // Голосование отключено
  const [_, copyToClipboard] = useCopyToClipboard();
  const messageData = message as any;

  if (isLoading) return null;
  if (message.role === 'user') return null;

  // Extract text from message parts
  const messageText = (
    messageData.parts as Array<any> | undefined
  )
    ?.filter((part: any) => part.type === 'text')
    .map((part: any) => part.text)
    .join('\n')
    .trim();

  // Copy text to clipboard
  const handleCopy = async () => {
    if (!messageText) {
      console.error("There's no text to copy!");
      console.error("Сообщение не содержит текста для копирования");
      return;
    }

    try {
      await copyToClipboard(messageText);
      console.log('Copied to clipboard!');
    } catch (error) {
      console.error('Failed to copy text:', error);
      console.error("Не удалось скопировать текст в буфер обмена");
    }
  };

  // Share message functionality
  const handleShare = async () => {
    if (!messageText) {
      console.error("There's no text to share!");
      console.error("Сообщение не содержит текста для отправки");
      return;
    }

    try {
      if (navigator.share) {
        await navigator.share({
          title: 'Сообщение от Авроры',
          text: messageText,
        });
      } else {
        // Fallback: copy to clipboard
        await copyToClipboard(messageText);
        console.log('Copied to clipboard (share not available)');
      }
    } catch (error) {
      console.error('Error sharing message:', error);
      console.error("Не удалось поделиться сообщением");
    }
  };

  // Call tool functionality
  const handleCallTool = async (toolName: string) => {
    if (!messageText) {
      console.error("Сообщение не содержит текста для вызова инструмента");
      return;
    }

    try {
      const response = await fetch('/api/tools/call', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          toolName,
          toolArgs: {}, // Можно добавить параметры позже
          chatId,
          messageText: messageText.substring(0, 100) + (messageText.length > 100 ? '...' : ''),
        }),
      });

      if (!response.ok) {
        throw new Error(`Ошибка при вызове инструмента: ${response.status}`);
      }

      const result = await response.json();
      console.log(`✅ Инструмент ${toolName} выполнен успешно`, result);

      // Создаем сообщение с результатом инструмента
      const toolMessage: UIMessage = {
        id: generateUUID(),
        role: 'assistant', // Используем role: 'tool' для результатов инструментов
        parts: [
          {
            type: 'text',
            text: `**Tool: ${toolName}**\n\n${messageText || 'Результат выполнения инструмента:'}\n\`\`\`\n${JSON.stringify(result.result, null, 2)}\n\`\`\``
          }
        ],
        createdAt: new Date(),
        attachments: [],
      };

      // Добавляем результат инструмента как новое сообщение в чат
      if (setMessages) {
        setMessages((messages: UIMessage[]) => [...messages, toolMessage]);
        console.log('📨 Результат инструмента добавлен в чат');
      } else {
        // Fallback: перезагрузка страницы
        window.location.reload();
      }
    } catch (error) {
      console.error('❌ Ошибка при вызове инструмента:', error);
      alert(`Не удалось выполнить инструмент ${toolName}: ${error instanceof Error ? error.message : 'Неизвестная ошибка'}`);
    }
  };

  return (
    <TooltipProvider delayDuration={0}>
      <div className="flex flex-row gap-2">
        {/* Copy action */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              className="py-1 px-2 h-fit text-muted-foreground"
              variant="outline"
              onClick={handleCopy}
            >
              <CopyIcon />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Copy</TooltipContent>
        </Tooltip>

        {/* Share action */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              className="py-1 px-2 h-fit text-muted-foreground"
              variant="outline"
              onClick={handleShare}
            >
              <ShareIcon />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Share</TooltipContent>
        </Tooltip>

        {/* Create Room action */}
        {onSaveToRoom && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                className="py-1 px-2 h-fit text-muted-foreground"
                variant="outline"
                onClick={onSaveToRoom}
              >
                <HomeIcon size={16} />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Create Room</TooltipContent>
          </Tooltip>
        )}

        {/* Call Tool dropdown */}
        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                className="py-1 px-2 h-fit text-muted-foreground"
                variant="outline"
              >
                <DropdownMenuTrigger asChild>
                  <div className="flex items-center gap-1">
                    <PenIcon />
                  </div>
                </DropdownMenuTrigger>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Call Tool</TooltipContent>
          </Tooltip>
          <DropdownMenuContent className="w-48">
            <DropdownMenuItem onClick={() => handleCallTool('getWeather')}>
              Get Weather
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Голосование отключено */}
        {false && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                data-testid="message-upvote"
                className="py-1 px-2 h-fit text-muted-foreground !pointer-events-auto"
                disabled={vote?.isUpvoted ?? false}
                variant="outline"
              >
                {/* <ThumbUpIcon /> */}
              </Button>
            </TooltipTrigger>
            <TooltipContent>Голосовать за ответ</TooltipContent>
          </Tooltip>
        )}

        {false && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                data-testid="message-downvote"
                className="py-1 px-2 h-fit text-muted-foreground !pointer-events-auto"
                variant="outline"
                disabled={vote ? !vote.isUpvoted : false}
              >
                {/* <ThumbDownIcon /> */}
              </Button>
            </TooltipTrigger>
            <TooltipContent>Голосовать против ответа</TooltipContent>
          </Tooltip>
        )}
      </div>
    </TooltipProvider>
  );
}

export const MessageActions = memo(
  PureMessageActions,
  (prevProps, nextProps) => {
    if (!equal(prevProps.vote, nextProps.vote)) return false;
    if (prevProps.isLoading !== nextProps.isLoading) return false;
    if (prevProps.chatId !== nextProps.chatId) return false;
    if (prevProps.message?.id !== nextProps.message?.id) return false;

    return true;
  },
);
