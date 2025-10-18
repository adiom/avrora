import { NextResponse } from 'next/server';
import { auth } from '@/app/(auth)/auth';
import { getReflectionChats } from '@/lib/db/queries';

export const maxDuration = 30;

/**
 * GET /api/avrora/reflection
 * Получить чаты саморефлексии Avrora
 */
export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const limit = Number.parseInt(searchParams.get('limit') || '20', 10);
    const offset = Number.parseInt(searchParams.get('offset') || '0', 10);

    const chats = await getReflectionChats({ limit, offset });

    return NextResponse.json({
      chats,
      count: chats.length,
      limit,
      offset,
    });
  } catch (error) {
    console.error('Error fetching reflection chats:', error);
    return NextResponse.json(
      { error: 'Failed to fetch reflection chats' },
      { status: 500 },
    );
  }
}

/**
 * POST /api/avrora/reflection
 * Запустить процесс саморефлексии вручную
 */
export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // TODO: Реализовать запуск процесса саморефлексии
    // Пока просто заглушка
    return NextResponse.json({
      success: true,
      message: 'Reflection process will be implemented in the worker',
    });
  } catch (error) {
    console.error('Error starting reflection:', error);
    return NextResponse.json(
      { error: 'Failed to start reflection' },
      { status: 500 },
    );
  }
}
