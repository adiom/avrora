import { auth } from '@/app/(auth)/auth';
import type { NextRequest } from 'next/server';
import {
  getRecentChatsForUser,
  getRecentDocumentsForUser,
} from '@/lib/db/queries';

export async function GET(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return Response.json(
        { message: 'Требуется авторизация' },
        { status: 401 },
      );
    }

    const { searchParams } = request.nextUrl;
    const limit = Number.parseInt(searchParams.get('limit') ?? '20', 10);
    const safeLimit = Number.isFinite(limit) && limit > 0 ? limit : 20;

    const [chats, documents] = await Promise.all([
      getRecentChatsForUser({
        userId: session.user.id,
        limit: safeLimit,
      }),
      getRecentDocumentsForUser({
        userId: session.user.id,
        limit: safeLimit,
      }),
    ]);

    return Response.json({ chats, documents });
  } catch (error) {
    console.error('Не удалось получить список материалов для комнат', error);
    return Response.json(
      { message: 'Не удалось загрузить материалы' },
      { status: 500 },
    );
  }
}
