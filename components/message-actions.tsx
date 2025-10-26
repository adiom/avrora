import type { UIMessage } from '@/lib/types/messages';
// import { useSWRConfig } from 'swr'; // Голосование отключено
import { useCopyToClipboard } from 'usehooks-ts';

import type { Vote } from '@/lib/db/schema';

import { CopyIcon, ShareIcon, BoxIcon, FileIcon, HomeIcon, InfoIcon } from './icons';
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
import { memo } from 'react';
import equal from 'fast-deep-equal';

export function PureMessageActions({
  chatId,
  message,
  vote,
  isLoading,
  onSaveToRoom,
}: {
  chatId: string;
  message: UIMessage;
  vote: Vote | undefined;
  isLoading: boolean;
  onSaveToRoom?: () => void;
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

  // Add to memory functionality
  const handleAddToMemory = async (category: 'insight' | 'pattern' | 'knowledge' | 'decision' | 'reflection') => {
    if (!messageText) {
      console.error("Сообщение не содержит текста для добавления в память");
      return;
    }

    try {
      // Make API call to add to memory
      const response = await fetch('/api/memory', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          category,
          content: messageText,
          importance: 7, // Default importance
          tags: ['message-action'],
          context: {
            source: 'message-action',
            originalMessageId: message.id,
            chatId,
          },
          userId: null, // This would be the actual user ID in a real implementation
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to add to memory');
      }

      const result = await response.json();

      console.log(`Сообщение сохранено в категорию: ${category}`);
    } catch (error) {
      console.error('Error adding to memory:', error);
      console.error("Не удалось добавить сообщение в память");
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
                <HomeIcon />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Create Room</TooltipContent>
          </Tooltip>
        )}

        {/* Add to Memory dropdown */}
        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                className="py-1 px-2 h-fit text-muted-foreground"
                variant="outline"
              >
                <DropdownMenuTrigger asChild>
                  <div className="flex items-center gap-1">
                    <InfoIcon />
                  </div>
                </DropdownMenuTrigger>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Add to Memory</TooltipContent>
          </Tooltip>
          <DropdownMenuContent className="w-48">
            <DropdownMenuItem onClick={() => handleAddToMemory('insight')}>
              Insight
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleAddToMemory('pattern')}>
              Pattern
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleAddToMemory('knowledge')}>
              Knowledge
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleAddToMemory('decision')}>
              Decision
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleAddToMemory('reflection')}>
              Reflection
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
                disabled={vote?.isUpvoted}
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
                disabled={vote && !vote.isUpvoted}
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

    return true;
  },
);
