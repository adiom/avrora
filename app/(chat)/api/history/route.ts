import { auth } from '@/app/(auth)/auth';
import type { NextRequest } from 'next/server';
import { getAllVisibleChats } from '@/lib/db/queries';

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;

  const limit = Number.parseInt(searchParams.get('limit') || '10');
  const startingAfter = searchParams.get('starting_after');
  const endingBefore = searchParams.get('ending_before');

  if (startingAfter && endingBefore) {
    return Response.json(
      'Only one of starting_after or ending_before can be provided!',
      { status: 400 },
    );
  }

  const session = await auth();

  try {
    // Неавторизованным ничего не показываем
    if (!session?.user?.id) {
      return Response.json({ chats: [], hasMore: false });
    }

    const chats = await getAllVisibleChats({
      userId: session.user.id,
      limit,
      startingAfter,
      endingBefore,
    });

    return Response.json(chats);
  } catch (_) {
    return Response.json('Failed to fetch chats!', { status: 500 });
  }
}
