import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import type { UIMessage } from 'ai';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps, HTMLAttributes } from 'react';

export type MessageProps = HTMLAttributes<HTMLDivElement> & {
  from: UIMessage['role'];
};

export const Message = ({ className, from, ...props }: MessageProps) => (
  <div
    className={cn(
      'group flex w-full items-start gap-3 md:gap-4 py-2',
      from === 'user' ? 'is-user justify-end' : 'is-assistant justify-start',
      className,
    )}
    {...props}
  />
);

const messageContentVariants = cva(
  'flex flex-col gap-2 overflow-hidden rounded-2xl text-sm shadow-sm',
  {
    variants: {
      variant: {
        contained: [
          'max-w-[85%] px-4 py-3',
          'group-[.is-user]:bg-gradient-to-br group-[.is-user]:from-blue-500 group-[.is-user]:to-blue-600 group-[.is-user]:text-white group-[.is-user]:shadow-lg',
          'group-[.is-assistant]:bg-gradient-to-br group-[.is-assistant]:from-gray-50 group-[.is-assistant]:to-gray-100 group-[.is-assistant]:dark:from-gray-800 group-[.is-assistant]:dark:to-gray-900 group-[.is-assistant]:text-foreground group-[.is-assistant]:border group-[.is-assistant]:border-gray-200 group-[.is-assistant]:dark:border-gray-700',
        ],
        flat: [
          'group-[.is-user]:max-w-[85%] group-[.is-user]:bg-gradient-to-br group-[.is-user]:from-blue-500 group-[.is-user]:to-blue-600 group-[.is-user]:px-4 group-[.is-user]:py-3 group-[.is-user]:text-white group-[.is-user]:shadow-lg',
          'group-[.is-assistant]:text-foreground group-[.is-assistant]:bg-transparent',
        ],
      },
    },
    defaultVariants: {
      variant: 'contained',
    },
  },
);

export type MessageContentProps = HTMLAttributes<HTMLDivElement> &
  VariantProps<typeof messageContentVariants>;

export const MessageContent = ({
  children,
  className,
  variant,
  ...props
}: MessageContentProps) => (
  <div
    className={cn(messageContentVariants({ variant, className }))}
    {...props}
  >
    {children}
  </div>
);

export type MessageAvatarProps = ComponentProps<typeof Avatar> & {
  src: string;
  name?: string;
};

export const MessageAvatar = ({
  src,
  name,
  className,
  ...props
}: MessageAvatarProps) => (
  <Avatar
    className={cn('size-9 ring-2 ring-blue-500/20 shadow-lg', className)}
    {...props}
  >
    <AvatarImage alt="" className="mt-0 mb-0" src={src} />
    <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-600 text-white font-semibold">
      {name?.slice(0, 2) || 'ME'}
    </AvatarFallback>
  </Avatar>
);
