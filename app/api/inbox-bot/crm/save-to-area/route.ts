import type { NextRequest } from 'next/server';
import { auth } from '@/app/(auth)/auth';
import { db } from '@/lib/db/queries';
import { roomItem, inboxMessage } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

interface SaveToRoomBody {
  messageId: string;
  roomId: string;
  summary?: string;
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    const database = db;

    if (!session?.user) {
      return new Response('Unauthorized', { status: 401 });
    }

    if (!database) {
      console.error('Database connection is not configured');
      return new Response('Database is not configured', { status: 500 });
    }

    const body: SaveToRoomBody = await request.json();
    const { messageId, roomId, summary } = body;

    if (!(messageId && roomId)) {
      return new Response('messageId and roomId are required', { status: 400 });
    }

    // Проверяем существование сообщения
    const [message] = await database
      .select()
      .from(inboxMessage)
      .where(eq(inboxMessage.id, messageId))
      .limit(1);

    if (!message) {
      return new Response('Message not found', { status: 404 });
    }

    // Добавляем в room
    const [newItem] = await database
      .insert(roomItem)
      .values({
        roomId,
        resourceType: 'inbox_message',
        resourceId: messageId,
        summary: summary || message.text.slice(0, 200),
      })
      .returning();

    return Response.json(newItem);
  } catch (error) {
    console.error('Error saving inbox message to area:', error);
    return new Response('Internal Server Error', { status: 500 });
  }
}
