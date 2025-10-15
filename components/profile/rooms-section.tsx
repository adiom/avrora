'use client';

import { useCallback, useMemo, useState } from 'react';
import useSWR from 'swr';
import { formatDistanceToNow } from 'date-fns';
import { ru } from 'date-fns/locale';
import Link from 'next/link';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/components/toast';
import { fetcher, cn } from '@/lib/utils';
import type { RoomSummary } from '@/lib/types/project';
import {
  MoreHorizontalIcon,
  PencilEditIcon,
  TrashIcon,
} from '@/components/icons';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

type RoomsResponse = {
  rooms: Array<RoomSummary>;
};

type RoomsSectionProps = {
  readonly initialRooms: Array<RoomSummary>;
};

const DEFAULT_COLOR = '#4f46ef';

export function RoomsSection({ initialRooms }: RoomsSectionProps) {
  const { data, mutate, isLoading } = useSWR<RoomsResponse>(
    '/api/rooms',
    fetcher,
    {
      fallbackData: { rooms: initialRooms },
      revalidateOnFocus: false,
    },
  );

  const rooms = data?.rooms ?? [];

  const [isCreateDialogOpen, setCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setEditDialogOpen] = useState(false);
  const [createState, setCreateState] = useState({
    name: '',
    description: '',
    icon: '',
    color: DEFAULT_COLOR,
  });
  const [editState, setEditState] = useState({
    id: '',
    name: '',
    description: '',
    icon: '',
    color: DEFAULT_COLOR,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [roomToDelete, setFolderToDelete] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const resetCreateState = useCallback(() => {
    setCreateState({
      name: '',
      description: '',
      icon: '',
      color: DEFAULT_COLOR,
    });
  }, []);

  const handleCreate = useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (isSubmitting) return;

      if (!createState.name.trim()) {
        toast({ type: 'error', description: 'Название комнаты обязательно' });
        return;
      }

      setIsSubmitting(true);
      try {
        const response = await fetch('/api/rooms', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: createState.name,
            description: createState.description || undefined,
            icon: createState.icon || undefined,
            color: createState.color || undefined,
          }),
        });

        if (!response.ok) {
          const body = await response.json().catch(() => null);
          throw new Error(body?.message ?? 'Ошибка создания комнати');
        }

        toast({
          type: 'success',
          description: 'Папка создана',
        });
        resetCreateState();
        setCreateDialogOpen(false);
        await mutate();
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : 'Ошибка создания комнати';
        toast({ type: 'error', description: message });
      } finally {
        setIsSubmitting(false);
      }
    },
    [createState, isSubmitting, mutate, resetCreateState],
  );

  const openEditDialog = useCallback((room: RoomSummary) => {
    setEditState({
      id: room.room.id,
      name: room.room.name,
      description: room.room.description ?? '',
      icon: room.room.icon ?? '',
      color: room.room.color ?? DEFAULT_COLOR,
    });
    setEditDialogOpen(true);
  }, []);

  const handleEdit = useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (isSubmitting) return;

      setIsSubmitting(true);
      try {
        const response = await fetch(`/api/rooms/${editState.id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: editState.name,
            description: editState.description,
            icon: editState.icon,
            color: editState.color,
          }),
        });

        if (!response.ok) {
          const body = await response.json().catch(() => null);
          throw new Error(body?.message ?? 'Ошибка обновления комнати');
        }

        toast({
          type: 'success',
          description: 'Папка обновлена',
        });
        setEditDialogOpen(false);
        await mutate();
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : 'Ошибка обновления комнати';
        toast({ type: 'error', description: message });
      } finally {
        setIsSubmitting(false);
      }
    },
    [editState, isSubmitting, mutate],
  );

  const handleDelete = useCallback(async () => {
    if (!roomToDelete || !roomToDelete.id) return;

    try {
      const response = await fetch(`/api/rooms/${roomToDelete.id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.message ?? 'Ошибка удаления комнати');
      }

      toast({
        type: 'success',
        description: 'Папка удалена',
      });
      await mutate();
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Ошибка удаления комнати';
      toast({ type: 'error', description: message });
    } finally {
      setFolderToDelete(null);
    }
  }, [roomToDelete, mutate]);

  const emptyState = rooms.length === 0;

  const sortedFolders = useMemo(() => {
    return [...rooms]
      .filter((item) => item?.room)
      .sort((a, b) => {
        const aDate = new Date(
          a?.room?.updatedAt ?? a?.room?.createdAt ?? 0,
        ).getTime();
        const bDate = new Date(
          b?.room?.updatedAt ?? b?.room?.createdAt ?? 0,
        ).getTime();
        return bDate - aDate;
      });
  }, [rooms]);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-4">
          <div>
            <CardTitle>Проектные комнати</CardTitle>
            <CardDescription>
              Группируйте чаты и документы по проектам
            </CardDescription>
          </div>
          <Dialog open={isCreateDialogOpen} onOpenChange={setCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button>Создать комнату</Button>
            </DialogTrigger>
            <DialogContent>
              <form onSubmit={handleCreate} className="space-y-4">
                <DialogHeader>
                  <DialogTitle>Новая проектная комната</DialogTitle>
                  <DialogDescription>
                    Задайте название и описание для быстрой навигации
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-3">
                  <div className="space-y-2">
                    <Label htmlFor="project-room-name">Название</Label>
                    <Input
                      id="project-room-name"
                      value={createState.name}
                      onChange={(event) =>
                        setCreateState((prev) => ({
                          ...prev,
                          name: event.target.value,
                        }))
                      }
                      required
                      maxLength={128}
                      placeholder="Например: Рефакторинг редактора"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="project-room-description">
                      Описание (системная роль комнаты)
                    </Label>
                    <Textarea
                      id="project-room-description"
                      value={createState.description}
                      onChange={(event) =>
                        setCreateState((prev) => ({
                          ...prev,
                          description: event.target.value,
                        }))
                      }
                      maxLength={512}
                      placeholder="Опишите назначение комнаты - это поможет ИИ понять свою роль в проекте"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="project-room-icon">Иконка</Label>
                      <Input
                        id="project-room-icon"
                        value={createState.icon}
                        onChange={(event) =>
                          setCreateState((prev) => ({
                            ...prev,
                            icon: event.target.value,
                          }))
                        }
                        maxLength={32}
                        placeholder="Например: 🚀"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="project-room-color">Цвет</Label>
                      <Input
                        id="project-room-color"
                        type="color"
                        value={createState.color}
                        onChange={(event) =>
                          setCreateState((prev) => ({
                            ...prev,
                            color: event.target.value,
                          }))
                        }
                      />
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setCreateDialogOpen(false);
                      resetCreateState();
                    }}
                  >
                    Отмена
                  </Button>
                  <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? 'Создание...' : 'Создать'}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="text-muted-foreground">Загрузка папок...</div>
        ) : emptyState ? (
          <div className="text-center text-muted-foreground py-10 space-y-2">
            <p>Пока нет проектных папок</p>
            <p className="text-sm">
              Создайте первую комнату, чтобы упорядочить чаты и документы
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {sortedFolders.map((item, index) => (
              <div
                key={item.room.id}
                className="border rounded-lg p-4 flex items-start justify-between gap-4"
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <div
                      className={cn(
                        'w-2 h-6 rounded-sm',
                        item.room.color ? '' : 'bg-muted',
                      )}
                      style={{
                        backgroundColor: item.room.color ?? undefined,
                      }}
                    />
                    <div className="text-lg font-semibold flex items-center gap-2">
                      {item.room.icon ? <span>{item.room.icon}</span> : null}
                      <span>{item.room.name}</span>
                    </div>
                    <Badge variant="secondary">
                      {item.itemsCount} материалов
                    </Badge>
                  </div>
                  {item.room.description ? (
                    <p className="text-sm text-muted-foreground">
                      {item.room.description}
                    </p>
                  ) : null}
                  <span className="text-xs text-muted-foreground">
                    Обновлено{' '}
                    {formatDistanceToNow(
                      new Date(item.room.updatedAt ?? item.room.createdAt),
                      {
                        addSuffix: true,
                        locale: ru,
                      },
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/rooms/${item.room.id}`}>Открыть</Link>
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon">
                        <MoreHorizontalIcon />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onSelect={() => openEditDialog(item)}
                        className="cursor-pointer"
                      >
                        <PencilEditIcon size={16} />
                        Переименовать
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onSelect={() =>
                          setFolderToDelete({
                            id: item.room.id,
                            name: item.room.name,
                          })
                        }
                        className="cursor-pointer text-destructive focus:bg-destructive/10"
                      >
                        <TrashIcon size={16} />
                        Удалить
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <Dialog open={isEditDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <form onSubmit={handleEdit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Редактирование комнати</DialogTitle>
              <DialogDescription>
                Обновите название или описание при необходимости
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="project-room-edit-name">Название</Label>
                <Input
                  id="project-room-edit-name"
                  value={editState.name}
                  onChange={(event) =>
                    setEditState((prev) => ({
                      ...prev,
                      name: event.target.value,
                    }))
                  }
                  required
                  maxLength={128}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="project-room-edit-description">
                  Описание (системная роль комнаты)
                </Label>
                <Textarea
                  id="project-room-edit-description"
                  value={editState.description}
                  onChange={(event) =>
                    setEditState((prev) => ({
                      ...prev,
                      description: event.target.value,
                    }))
                  }
                  maxLength={512}
                  placeholder="Опишите назначение комнаты - это поможет ИИ понять свою роль в проекте"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="project-room-edit-icon">Иконка</Label>
                  <Input
                    id="project-room-edit-icon"
                    value={editState.icon}
                    onChange={(event) =>
                      setEditState((prev) => ({
                        ...prev,
                        icon: event.target.value,
                      }))
                    }
                    maxLength={32}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="project-room-edit-color">Цвет</Label>
                  <Input
                    id="project-room-edit-color"
                    type="color"
                    value={editState.color}
                    onChange={(event) =>
                      setEditState((prev) => ({
                        ...prev,
                        color: event.target.value,
                      }))
                    }
                  />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditDialogOpen(false)}
              >
                Отмена
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Сохранение...' : 'Сохранить'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(roomToDelete)}
        onOpenChange={(open) => {
          if (!open) setFolderToDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Удалить комнату?</AlertDialogTitle>
            <AlertDialogDescription>
              Все привязки материалов будут удалены, но сами чаты и документы
              останутся.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Отмена</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive hover:bg-destructive/90"
              onClick={handleDelete}
            >
              Удалить
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
