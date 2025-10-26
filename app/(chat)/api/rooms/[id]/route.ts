import { auth } from '@/app/(auth)/auth';
import type { NextRequest } from 'next/server';
import { deleteRoom, getRoomWithItems, updateRoom } from '@/lib/db/queries';

type Params = {
  params: Promise<{
    id: string;
  }>;
};

export async function GET(_request: NextRequest, context: Params) {
  try {
    const params = await context.params;
    const session = await auth();

    if (!session?.user?.id) {
      return Response.json(
        { message: 'Требуется авторизация' },
        { status: 401 },
      );
    }

    const room = await getRoomWithItems({
      roomId: params.id,
      userId: session.user.id,
    });

    if (!room) {
      return Response.json({ message: 'Комната не найдена' }, { status: 404 });
    }

    return Response.json({
      room: room.folder,
      items: room.items,
    });
  } catch (error) {
    console.error('Не удалось получить комнату', error);
    return Response.json(
      { message: 'Не удалось получить комнату' },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest, context: Params) {
  try {
    const params = await context.params;
    const session = await auth();

    if (!session?.user?.id) {
      return Response.json(
        { message: 'Требуется авторизация' },
        { status: 401 },
      );
    }

    const body = await request.json();

    const updates = {
      name: typeof body?.name === 'string' ? body.name.trim() : undefined,
      description:
        typeof body?.description === 'string'
          ? body.description.slice(0, 512)
          : undefined,
      icon: typeof body?.icon === 'string' ? body.icon.slice(0, 32) : undefined,
      color:
        typeof body?.color === 'string' ? body.color.slice(0, 16) : undefined,
    };

    if (updates.name !== undefined && !updates.name) {
      return Response.json(
        { message: 'Название комнаты не может быть пустым' },
        { status: 400 },
      );
    }

    if (updates.name && updates.name.length > 128) {
      return Response.json(
        { message: 'Название должно быть короче 128 символов' },
        { status: 400 },
      );
    }

    const room = await updateRoom({
      roomId: params.id,
      userId: session.user.id,
      ...updates,
    });

    if (!room) {
      return Response.json({ message: 'Комната не найдена' }, { status: 404 });
    }

    return Response.json({ room });
  } catch (error) {
    console.error('Не удалось обновить комнату', error);
    return Response.json(
      { message: 'Не удалось обновить комнату' },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: NextRequest, context: Params) {
  try {
    const params = await context.params;
    const session = await auth();

    if (!session?.user?.id) {
      return Response.json(
        { message: 'Требуется авторизация' },
        { status: 401 },
      );
    }

    const deleted = await deleteRoom({
      roomId: params.id,
      userId: session.user.id,
    });

    if (!deleted) {
      return Response.json({ message: 'Комната не найдена' }, { status: 404 });
    }

    return Response.json({ success: true });
  } catch (error) {
    console.error('Не удалось удалить комнату', error);
    return Response.json(
      { message: 'Не удалось удалить комнату' },
      { status: 500 },
    );
  }
}
