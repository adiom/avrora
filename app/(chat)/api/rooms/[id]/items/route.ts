import { auth } from '@/app/(auth)/auth';
import type { NextRequest } from 'next/server';
import { addItemToRoom } from '@/lib/db/queries';
import { ROOM_RESOURCE_TYPES } from '@/lib/types/project';

type Params = {
  params: Promise<{
    id: string;
  }>;
};

export async function POST(request: NextRequest, context: Params) {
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
    const resourceId =
      typeof body?.resourceId === 'string' ? body.resourceId : '';
    const resourceType = body?.resourceType;

    if (!resourceId) {
      return Response.json(
        { message: 'Не указан идентификатор материала' },
        { status: 400 },
      );
    }

    if (!ROOM_RESOURCE_TYPES.includes(resourceType)) {
      return Response.json(
        { message: 'Некорректный тип материала' },
        { status: 400 },
      );
    }

    const item = await addItemToRoom({
      roomId: params.id,
      userId: session.user.id,
      resourceId,
      resourceType,
    });

    if (!item) {
      return Response.json(
        { message: 'Не удалось добавить материал' },
        { status: 404 },
      );
    }

    return Response.json({ item }, { status: 201 });
  } catch (error) {
    console.error('Не удалось добавить материал в комнату', error);
    return Response.json(
      { message: 'Не удалось добавить материал в комнату' },
      { status: 500 },
    );
  }
}
