import { auth } from '@/app/(auth)/auth';
import {
  addMessageToRoom,
  getRoomsForMessage,
  listRooms,
} from '@/lib/db/queries';
import { NextResponse } from 'next/server';

// GET /api/messages/[messageId]/rooms - получить обласы где используется сообщение
export async function GET(
  _request: Request,
  { params }: { params: { messageId: string } },
) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Требуется авторизация' },
        { status: 401 },
      );
    }

    const rooms = await getRoomsForMessage({
      messageId: params.messageId,
      userId: session.user.id,
    });

    return NextResponse.json(rooms);
  } catch (error) {
    console.error('Error getting rooms for message:', error);
    return NextResponse.json(
      { error: 'Не удалось получить список облас' },
      { status: 500 },
    );
  }
}

// POST /api/messages/[messageId]/rooms - добавить сообщение в обласу
export async function POST(
  request: Request,
  { params }: { params: { messageId: string } },
) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Требуется авторизация' },
        { status: 401 },
      );
    }

    const { roomId, summary } = await request.json();

    if (!roomId) {
      return NextResponse.json(
        { error: 'Необходимо указать roomId' },
        { status: 400 },
      );
    }

    const result = await addMessageToRoom({
      messageId: params.messageId,
      roomId,
      userId: session.user.id,
      summary,
    });

    if (!result) {
      return NextResponse.json(
        { error: 'Не удалось добавить сообщение в обласу' },
        { status: 400 },
      );
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error('Error adding message to area:', error);
    return NextResponse.json(
      { error: 'Не удалось добавить сообщение в обласу' },
      { status: 500 },
    );
  }
}

// GET /api/messages/[messageId]/available-rooms - получить доступные обласы для добавления
export async function getAvailableRooms(
  _request: Request,
  { params }: { params: { messageId: string } },
) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: 'Требуется авторизация' },
        { status: 401 },
      );
    }

    // Получаем все обласы пользователя
    const allRooms = await listRooms({ userId: session.user.id });

    // Получаем обласы где уже есть это сообщение
    const messageRooms = await getRoomsForMessage({
      messageId: params.messageId,
      userId: session.user.id,
    });

    const messageRoomIds = new Set(messageRooms.map((r) => r.room.id));

    // Фильтруем - показываем только те, где еще нет этого сообщения
    const availableRooms = allRooms.filter(
      (r) => !messageRoomIds.has(r.room.id),
    );

    return NextResponse.json(availableRooms);
  } catch (error) {
    console.error('Error getting available rooms:', error);
    return NextResponse.json(
      { error: 'Не удалось получить список доступных облас' },
      { status: 500 },
    );
  }
}
