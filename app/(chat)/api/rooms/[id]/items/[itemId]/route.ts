import { auth } from '@/app/(auth)/auth';
import type { NextRequest } from 'next/server';
import { removeItemFromRoom } from '@/lib/db/queries';

type Params = {
  params: Promise<{
    id: string;
    itemId: string;
  }>;
};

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

    const removed = await removeItemFromRoom({
      itemId: params.itemId,
      userId: session.user.id,
    });

    if (!removed) {
      return Response.json({ message: 'Материал не найден' }, { status: 404 });
    }

    return Response.json({ success: true });
  } catch (error) {
    console.error('Не удалось удалить материал из комнаты', error);
    return Response.json(
      { message: 'Не удалось удалить материал из комнаты' },
      { status: 500 },
    );
  }
}
