'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useWindowSize } from 'usehooks-ts';

import { ModelSelector } from '@/components/model-selector';
import { SidebarToggle } from '@/components/sidebar-toggle';
import { Button } from '@/components/ui/button';
import { PlusIcon } from './icons';
// import { useSidebar } from './ui/sidebar';
import { memo } from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';
import { type VisibilityType, VisibilitySelector } from './visibility-selector';
import type { Session } from 'next-auth';
import type { RoomMeta } from '@/lib/types/room';
import { FolderIcon } from 'lucide-react';

function PureChatHeader({
  chatId,
  selectedModelId,
  selectedVisibilityType,
  isReadonly,
  session,
  room,
  onModelChange,
}: {
  chatId: string;
  selectedModelId: string;
  selectedVisibilityType: VisibilityType;
  isReadonly: boolean;
  session: Session;
  room?: RoomMeta | null;
  onModelChange?: (modelId: string) => void;
}) {
  const router = useRouter();
  // const { open } = useSidebar();
  const open = false; // Всегда скрыт без SidebarProvider

  const { width: windowWidth } = useWindowSize();

  return (
    <header className="flex sticky top-0 bg-background/80 backdrop-blur-md py-3 items-center px-4 md:px-6 gap-4 border-b border-border/30">
      <SidebarToggle />

      {room ? (
        <Link
          href={`/rooms/${room.id}`}
          className="flex min-w-0 items-center gap-3 rounded-xl border border-orange-200/60 bg-gradient-to-r from-orange-50 to-rose-50 px-4 py-2 text-sm text-orange-800 transition-all duration-300 hover:from-orange-100 hover:to-rose-100 hover:shadow-lg hover:shadow-orange-200/50 dark:from-slate-800 dark:to-slate-700 dark:border-slate-600 dark:text-orange-200 dark:hover:from-slate-700 dark:hover:to-slate-600"
          title={room.name}
        >
          <span
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-orange-200/50 bg-white/80 text-base shadow-sm"
            style={room.color ? { backgroundColor: room.color } : undefined}
          >
            {room.icon ? (
              <span className="leading-none">{room.icon}</span>
            ) : (
              <FolderIcon className="h-4 w-4 text-orange-600" />
            )}
          </span>
          <span className="max-w-[160px] truncate font-semibold">
            {room.name}
          </span>
        </Link>
      ) : null}

      {(!open || windowWidth < 768) && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              className="order-2 md:order-1 h-9 px-4 ml-auto md:ml-0 bg-gradient-to-r from-orange-400 via-pink-400 to-violet-400 hover:from-orange-500 hover:via-pink-500 hover:to-violet-500 text-white shadow-lg hover:shadow-xl transition-all duration-300"
              onClick={() => {
                router.push('/');
                router.refresh();
              }}
            >
              <PlusIcon />
              <span className="md:sr-only">Сознание</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>Сознание</TooltipContent>
        </Tooltip>
      )}

      {!isReadonly && (
        <ModelSelector
          session={session}
          selectedModelId={selectedModelId}
          setSelectedModelId={onModelChange ?? (() => undefined)}
          className="order-1 md:order-2"
        />
      )}
    </header>
  );
}

export const ChatHeader = memo(PureChatHeader, (prevProps, nextProps) => {
  const sameRoom =
    prevProps.room?.id === nextProps.room?.id &&
    prevProps.room?.name === nextProps.room?.name &&
    prevProps.room?.icon === nextProps.room?.icon &&
    prevProps.room?.color === nextProps.room?.color;

  return (
    prevProps.selectedModelId === nextProps.selectedModelId &&
    prevProps.selectedVisibilityType === nextProps.selectedVisibilityType &&
    prevProps.isReadonly === nextProps.isReadonly &&
    prevProps.onModelChange === nextProps.onModelChange &&
    sameRoom
  );
});
