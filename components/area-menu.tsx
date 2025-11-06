'use client';

import { useCallback, useMemo, useState } from 'react';
import useSWR from 'swr';
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { fetcher } from '@/lib/utils';
import type { RoomSummary, RoomResourceType } from '@/lib/types/area';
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

type AreasResponse = {
  areas: RoomSummary[];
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
  const { data, mutate, isLoading } = useSWR<AreasResponse>(
    '/api/areas',
    fetcher,
    {
      revalidateOnFocus: false,
    },
  );

  const areas = useMemo(() => data?.areas ?? [], [data?.areas]);
  const [isDialogOpen, setDialogOpen] = useState(false);
  const [name, setName] = useState('');

  const handleAssign = useCallback(
    async (areaId: string) => {
      try {
        const response = await fetch(`/api/areas/${areaId}/items`, {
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
          throw new Error(body?.message ?? 'Не удалось добавить в область');
        }
        await mutate();
        onAssigned?.();
      } catch (error: unknown) {
        const _message =
          error instanceof Error
            ? error.message
            : 'Не удалось добавить в область';
      }
    },
    [mutate, onAssigned, resourceId, resourceType],
  );

  const handleCreate = useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      try {
        const response = await fetch('/api/areas', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ name }),
        });

        if (!response.ok) {
          const body = await response.json().catch(() => null);
          throw new Error(body?.message ?? 'Не удалось создать область');
        }

        const { area } = await response.json();

        setDialogOpen(false);
        setName('');
        await mutate();

        if (area?.id) {
          await handleAssign(area.id);
        }
      } catch (error: unknown) {
        const _message =
          error instanceof Error ? error.message : 'Не удалось создать область';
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
      ) : areas.length === 0 ? (
        <DropdownMenuItem
          className="cursor-pointer"
          onSelect={() => setDialogOpen(true)}
        >
          Создать первую область
        </DropdownMenuItem>
      ) : (
        <>
          {areas.map((item) => (
            <DropdownMenuItem
              key={item.area.id}
              className="cursor-pointer flex justify-between gap-2"
              onSelect={() => handleAssign(item.area.id)}
            >
              <span className="truncate">
                {item.area.icon ? `${item.area.icon} ` : ''}
                {item.area.name}
              </span>
              <span className="text-xs text-muted-foreground">
                {item.itemsCount}
              </span>
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="cursor-pointer"
            onSelect={() => setDialogOpen(true)}
          >
            Создать новую область
          </DropdownMenuItem>
        </>
      )}

      <Dialog open={isDialogOpen} onOpenChange={setDialogOpen}>
        <DialogTrigger />
        <DialogContent>
          <form onSubmit={handleCreate} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Новая область</DialogTitle>
              <DialogDescription>
                Область будет создана и материал автоматически добавится в неё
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
