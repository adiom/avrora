import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { auth } from '@/app/(auth)/auth';
import { getMessagesByChatIdPaginated } from '@/lib/db/queries';
import { convertToUIMessages } from '@/lib/utils';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const chatId = searchParams.get('chatId');
    const limit = Number.parseInt(searchParams.get('limit') || '50');
    const cursorParam = searchParams.get('cursor');
    const cursor = cursorParam ?? undefined;

    if (!chatId) {
      return NextResponse.json(
        { error: 'chatId is required' },
        { status: 400 },
      );
    }

    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Проверяем права доступа к чату
    const chat = await import('@/lib/db/queries').then((m) =>
      m.getChatById({ id: chatId }),
    );

    if (!chat) {
      return NextResponse.json({ error: 'Chat not found' }, { status: 404 });
    }

    if (chat.visibility === 'private' && chat.userId !== session.user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const messages = await getMessagesByChatIdPaginated({
      id: chatId,
      limit,
      cursor,
    });

    // Конвертируем сообщения в UI формат
    const uiMessages = convertToUIMessages(messages);

    return NextResponse.json({
      messages: uiMessages,
      hasMore: messages.length === limit,
      nextCursor: messages.length > 0 ? messages[0].id : null,
    });
  } catch (error) {
    console.error('❌ Error fetching paginated messages:', error);
    return NextResponse.json(
      { error: 'An error occurred while fetching messages' },
      { status: 500 },
    );
  }
}
