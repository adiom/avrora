'use client';

import { useCallback, useMemo, useState } from 'react';
import useSWR from 'swr';
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { toast } from '@/components/toast';
import { fetcher } from '@/lib/utils';
import type { RoomSummary, RoomResourceType } from '@/lib/types/project';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type RoomsResponse = {
  rooms: Array<RoomSummary>;
};

type RoomMenuProps = {
  readonly resourceId: string;
  readonly resourceType: RoomResourceType;
  readonly onAssigned?: () => void;
};

export function RoomMenu({
  resourceId,
  resourceType,
  onAssigned,
}: RoomMenuProps) {
  const { data, mutate, isLoading } = useSWR<RoomsResponse>(
    '/api/rooms',
    fetcher,
    {
      revalidateOnFocus: false,
    },
  );

  const rooms = useMemo(() => data?.rooms ?? [], [data?.rooms]);
  const [isDialogOpen, setDialogOpen] = useState(false);
  const [name, setName] = useState('');

  const handleAssign = useCallback(
    async (roomId: string) => {
      try {
        const response = await fetch(`/api/rooms/${roomId}/items`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            resourceId,
            resourceType,
          }),
        });

        if (!response.ok) {
          const body = await response.json().catch(() => null);
          throw new Error(body?.message ?? 'Не удалось добавить в комнату');
        }

        toast({
          type: 'success',
          description: 'Добавлено в проектную комнату',
        });
        await mutate();
        onAssigned?.();
      } catch (error: unknown) {
        const message =
          error instanceof Error
            ? error.message
            : 'Не удалось добавить в комнату';
        toast({ type: 'error', description: message });
      }
    },
    [mutate, onAssigned, resourceId, resourceType],
  );

  const handleCreate = useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      try {
        const response = await fetch('/api/rooms', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ name }),
        });

        if (!response.ok) {
          const body = await response.json().catch(() => null);
          throw new Error(body?.message ?? 'Не удалось создать комнату');
        }

        const { room } = await response.json();

        toast({
          type: 'success',
          description: 'Папка создана',
        });

        setDialogOpen(false);
        setName('');
        await mutate();

        if (room?.id) {
          await handleAssign(room.id);
        }
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : 'Не удалось создать комнату';
        toast({ type: 'error', description: message });
      }
    },
    [name, mutate, handleAssign],
  );

  return (
    <>
      {isLoading ? (
        <DropdownMenuItem className="text-muted-foreground">
          Загрузка...
        </DropdownMenuItem>
      ) : rooms.length === 0 ? (
        <DropdownMenuItem
          className="cursor-pointer"
          onSelect={() => setDialogOpen(true)}
        >
          Создать первую комнату
        </DropdownMenuItem>
      ) : (
        <>
          {rooms.map((room) => (
            <DropdownMenuItem
              key={room.room.id}
              className="cursor-pointer flex justify-between gap-2"
              onSelect={() => handleAssign(room.room.id)}
            >
              <span className="truncate">
                {room.room.icon ? `${room.room.icon} ` : ''}
                {room.room.name}
              </span>
              <span className="text-xs text-muted-foreground">
                {room.itemsCount}
              </span>
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="cursor-pointer"
            onSelect={() => setDialogOpen(true)}
          >
            Создать новую комнату
          </DropdownMenuItem>
        </>
      )}

      <Dialog open={isDialogOpen} onOpenChange={setDialogOpen}>
        <DialogTrigger />
        <DialogContent>
          <form onSubmit={handleCreate} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Новая проектная комната</DialogTitle>
              <DialogDescription>
                Папка будет создана и материал автоматически добавится в неё
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="quick-project-name">Название</Label>
              <Input
                id="quick-project-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                maxLength={128}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Отмена
              </Button>
              <Button type="submit" disabled={!name.trim()}>
                Создать и добавить
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
