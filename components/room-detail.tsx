'use client';

import { useMemo, useState, useCallback } from 'react';
import useSWR from 'swr';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import { ru } from 'date-fns/locale';

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/toast';
import type { Room, RoomItem } from '@/lib/db/schema';
import type { RoomItemDetails } from '@/lib/types/project';
import { fetcher } from '@/lib/utils';
import { TrashIcon, PencilEditIcon } from '@/components/icons';
import {
  FolderIcon,
  MessageCircleIcon,
  FileTextIcon,
  PlusIcon,
} from 'lucide-react';

type RoomResponse = {
  room: Room;
  items: Array<RoomItemDetails>;
};

type ResourcesResponse = {
  chats: Array<{
    id: string;
    title: string;
    createdAt: Date | string;
    visibility: string;
  }>;
  documents: Array<{
    id: string;
    title: string;
    createdAt: Date | string;
    kind: string;
  }>;
};

type RoomDetailProps = {
  readonly room: Room;
  readonly items: Array<RoomItemDetails>;
};

export function RoomDetail({ room, items }: RoomDetailProps) {
  const { data, mutate, isLoading } = useSWR<RoomResponse>(
    `/api/rooms/${room.id}`,
    fetcher,
    {
      fallbackData: { room, items },
      revalidateOnFocus: false,
    },
  );

  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [resourceTab, setResourceTab] = useState<'chat' | 'document'>('chat');
  const [editState, setEditState] = useState({
    name: '',
    description: '',
    icon: '',
    color: '#4f46ef',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: resources, isLoading: isResourcesLoading } =
    useSWR<ResourcesResponse>(
      isAddDialogOpen ? '/api/rooms/resources?limit=50' : null,
      fetcher,
      {
        revalidateOnFocus: false,
      },
    );

  const resolvedRoomId = data?.room.id ?? room.id;

  const itemsByType = useMemo(() => {
    const chats: Array<RoomItemDetails> = [];
    const documents: Array<RoomItemDetails> = [];
    const other: Array<RoomItemDetails> = [];

    (data?.items ?? []).forEach((item: RoomItemDetails) => {
      if (item.resourceType === 'chat') {
        chats.push(item);
      } else if (item.resourceType === 'document') {
        documents.push(item);
      } else {
        other.push(item);
      }
    });

    return { chats, documents, other };
  }, [data?.items]);

  const existingChatIds = useMemo(() => {
    return new Set(
      (data?.items ?? [])
        .filter((item: RoomItemDetails) => item.resourceType === 'chat')
        .map((item: RoomItemDetails) => item.resourceId),
    );
  }, [data?.items]);

  const existingDocumentIds = useMemo(() => {
    return new Set(
      (data?.items ?? [])
        .filter((item: RoomItemDetails) => item.resourceType === 'document')
        .map((item: RoomItemDetails) => item.resourceId),
    );
  }, [data?.items]);

  const handleRemoveItem = async (item: RoomItem) => {
    try {
      const response = await fetch(`/api/rooms/${room.id}/items/${item.id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.message ?? 'Не удалось удалить материал');
      }

      toast({
        type: 'success',
        description: 'Материал удалён из комнати',
      });
      await mutate();
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Не удалось удалить материал';
      toast({ type: 'error', description: message });
    }
  };

  const handleAddItem = async (
    resourceId: string,
    resourceType: 'chat' | 'document',
  ) => {
    try {
      const response = await fetch(`/api/rooms/${room.id}/items`, {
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
        throw new Error(
          body?.message ?? 'Не удалось добавить материал в комнату',
        );
      }

      toast({
        type: 'success',
        description: 'Материал добавлен в комнату',
      });
      await mutate();
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Не удалось добавить материал';
      toast({ type: 'error', description: message });
    }
  };

  const openEditDialog = useCallback(() => {
    setEditState({
      name: data?.room?.name ?? room.name,
      description: data?.room?.description ?? room.description ?? '',
      icon: data?.room?.icon ?? room.icon ?? '',
      color: data?.room?.color ?? room.color ?? '#4f46ef',
    });
    setIsEditDialogOpen(true);
  }, [data?.room, room]);

  const handleEdit = useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (isSubmitting) return;

      setIsSubmitting(true);
      try {
        const response = await fetch(`/api/rooms/${room.id}`, {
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
          description: 'Комната обновлена',
        });
        setIsEditDialogOpen(false);
        await mutate();
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : 'Ошибка обновления комнати';
        toast({ type: 'error', description: message });
      } finally {
        setIsSubmitting(false);
      }
    },
    [editState, isSubmitting, mutate, room.id],
  );

  const renderEmptyState = (title: string, description: string) => (
    <div className="border rounded-lg p-6 text-center text-muted-foreground">
      <p className="font-medium">{title}</p>
      <p className="text-sm mt-1">{description}</p>
    </div>
  );

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <div className="rounded-md bg-primary/10 p-2 text-primary">
                  <FolderIcon className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="flex items-center gap-2">
                    {data?.room.icon && <span>{data.room.icon}</span>}
                    {data?.room.name}
                    <Badge variant="secondary">
                      {data?.items?.length ?? 0} материалов
                    </Badge>
                  </CardTitle>
                  {data?.room.description ? (
                    <CardDescription>{data.room.description}</CardDescription>
                  ) : (
                    <CardDescription>
                      Добавляйте чаты, документы и другие файлы, чтобы держать
                      проект под рукой.
                    </CardDescription>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" asChild>
                <Link href={`/?roomId=${resolvedRoomId}`}>
                  <PlusIcon className="mr-2 h-4 w-4" />
                  Новый чат в комнате
                </Link>
              </Button>
              <Button variant="outline" onClick={openEditDialog}>
                <PencilEditIcon size={16} />
                <span className="ml-2">Редактировать</span>
              </Button>
              <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                <DialogTrigger asChild>
                  <Button>Добавить материалы</Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl">
                  <DialogHeader>
                    <DialogTitle>Добавление материалов</DialogTitle>
                    <DialogDescription>
                      Выберите чат или документ, чтобы связать его с комнатой
                    </DialogDescription>
                  </DialogHeader>
                  <div className="flex gap-3">
                    <Button
                      variant={resourceTab === 'chat' ? 'default' : 'outline'}
                      onClick={() => setResourceTab('chat')}
                    >
                      Чаты
                    </Button>
                    <Button
                      variant={
                        resourceTab === 'document' ? 'default' : 'outline'
                      }
                      onClick={() => setResourceTab('document')}
                    >
                      Документы
                    </Button>
                  </div>
                  <div className="max-h-72 overflow-y-auto mt-4 space-y-2">
                    {isResourcesLoading ? (
                      <div className="space-y-2">
                        {Array.from({ length: 5 }).map(() => (
                          <Skeleton
                            key={crypto.randomUUID()}
                            className="h-14 w-full rounded-md"
                          />
                        ))}
                      </div>
                    ) : resourceTab === 'chat' ? (
                      resources?.chats && resources.chats.length > 0 ? (
                        resources.chats.map((chatItem) => {
                          const alreadyAdded = existingChatIds.has(chatItem.id);
                          return (
                            <div
                              key={chatItem.id}
                              className="border rounded-lg p-3 flex items-center justify-between gap-4"
                            >
                              <div className="flex flex-col">
                                <span className="font-medium">
                                  {chatItem.title}
                                </span>
                                <span className="text-xs text-muted-foreground">
                                  {formatDistanceToNow(
                                    new Date(chatItem.createdAt),
                                    {
                                      addSuffix: true,
                                      locale: ru,
                                    },
                                  )}
                                </span>
                              </div>
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={alreadyAdded}
                                onClick={() =>
                                  handleAddItem(chatItem.id, 'chat')
                                }
                              >
                                {alreadyAdded ? 'Уже в комнате' : 'Добавить'}
                              </Button>
                            </div>
                          );
                        })
                      ) : (
                        renderEmptyState(
                          'Чаты не найдены',
                          'Начните новый диалог, чтобы добавить его в проект',
                        )
                      )
                    ) : resources?.documents &&
                      resources.documents.length > 0 ? (
                      resources.documents.map((documentItem) => {
                        const alreadyAdded = existingDocumentIds.has(
                          documentItem.id,
                        );
                        return (
                          <div
                            key={documentItem.id}
                            className="border rounded-lg p-3 flex items-center justify-between gap-4"
                          >
                            <div className="flex flex-col">
                              <span className="font-medium">
                                {documentItem.title}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {documentItem.kind}
                                {' • '}
                                {formatDistanceToNow(
                                  new Date(documentItem.createdAt),
                                  {
                                    addSuffix: true,
                                    locale: ru,
                                  },
                                )}
                              </span>
                            </div>
                            <Button
                              variant="secondary"
                              size="sm"
                              disabled={alreadyAdded}
                              onClick={() =>
                                handleAddItem(documentItem.id, 'document')
                              }
                            >
                              {alreadyAdded ? 'Уже в комнате' : 'Добавить'}
                            </Button>
                          </div>
                        );
                      })
                    ) : (
                      renderEmptyState(
                        'Документы не найдены',
                        'Сгенерируйте документ или импортируйте файл, чтобы добавить его в проект',
                      )
                    )}
                  </div>
                  <DialogFooter>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsAddDialogOpen(false)}
                    >
                      Закрыть
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageCircleIcon className="h-5 w-5" />
            Чаты
          </CardTitle>
          <CardDescription>
            Связанные беседы помогают быстро продолжить работу над проектом
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map(() => (
                <Skeleton
                  key={crypto.randomUUID()}
                  className="h-16 w-full rounded-md"
                />
              ))}
            </div>
          ) : itemsByType.chats.length === 0 ? (
            renderEmptyState(
              'Нет связанных чатов',
              'Добавьте чат из боковой панели или через диалог выше',
            )
          ) : (
            <div className="space-y-3">
              {itemsByType.chats.map((chatItem) => (
                <div
                  key={chatItem.id}
                  className="border rounded-lg p-4 flex items-center justify-between gap-4"
                >
                  <div className="flex flex-col gap-1">
                    <Link
                      href={{
                        pathname: `/chat/${chatItem.resourceId}`,
                        query: { roomId: resolvedRoomId },
                      }}
                      className="font-semibold hover:underline"
                    >
                      {chatItem.chat?.title ?? 'Чат'}
                    </Link>
                    <span className="text-xs text-muted-foreground">
                      {chatItem.chat?.visibility === 'public'
                        ? 'Публичный'
                        : 'Приватный'}
                      {' • '}
                      {formatDistanceToNow(
                        new Date(chatItem.chat?.createdAt ?? chatItem.addedAt),
                        {
                          addSuffix: true,
                          locale: ru,
                        },
                      )}
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleRemoveItem(chatItem)}
                  >
                    <TrashIcon />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileTextIcon className="h-5 w-5" />
            Документы
          </CardTitle>
          <CardDescription>
            Закреплённые документы остаются под рукой у команды
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map(() => (
                <Skeleton
                  key={crypto.randomUUID()}
                  className="h-16 w-full rounded-md"
                />
              ))}
            </div>
          ) : itemsByType.documents.length === 0 ? (
            renderEmptyState(
              'Нет привязанных документов',
              'Добавьте документ через диалог выше',
            )
          ) : (
            <div className="space-y-3">
              {itemsByType.documents.map((documentItem) => (
                <div
                  key={documentItem.id}
                  className="border rounded-lg p-4 flex items-center justify-between gap-4"
                >
                  <div className="flex flex-col gap-1">
                    <span className="font-semibold">
                      {documentItem.document?.title ?? 'Документ'}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {documentItem.document?.kind ?? 'unknown'}
                      {' • '}
                      {formatDistanceToNow(
                        new Date(
                          documentItem.document?.createdAt ??
                            documentItem.addedAt,
                        ),
                        {
                          addSuffix: true,
                          locale: ru,
                        },
                      )}
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleRemoveItem(documentItem)}
                  >
                    <TrashIcon />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {itemsByType.other.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Другие материалы</CardTitle>
            <CardDescription>
              Эти элементы пока не поддерживают предпросмотр
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {itemsByType.other.map((item) => (
                <div
                  key={item.id}
                  className="border rounded-lg p-4 flex items-center justify-between gap-4"
                >
                  <div>
                    <span className="font-semibold">
                      {item.resourceType} • {item.resourceId}
                    </span>
                    <p className="text-xs text-muted-foreground mt-1">
                      Добавлено{' '}
                      {formatDistanceToNow(new Date(item.addedAt), {
                        addSuffix: true,
                        locale: ru,
                      })}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleRemoveItem(item)}
                  >
                    <TrashIcon />
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <form onSubmit={handleEdit} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Редактирование комнати</DialogTitle>
              <DialogDescription>
                Обновите название, описание и другие параметры комнаты
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="room-edit-name">Название</Label>
                <Input
                  id="room-edit-name"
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
                <Label htmlFor="room-edit-description">
                  Описание (системная роль комнаты)
                </Label>
                <Textarea
                  id="room-edit-description"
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
                  <Label htmlFor="room-edit-icon">Иконка</Label>
                  <Input
                    id="room-edit-icon"
                    value={editState.icon}
                    onChange={(event) =>
                      setEditState((prev) => ({
                        ...prev,
                        icon: event.target.value,
                      }))
                    }
                    maxLength={32}
                    placeholder="Например: 🚀"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="room-edit-color">Цвет</Label>
                  <Input
                    id="room-edit-color"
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
                onClick={() => setIsEditDialogOpen(false)}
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
    </div>
  );
}
