import { auth } from '@/app/(auth)/auth';
import {
  addMessageToArea,
  getAreasForMessage,
  listAreas,
} from '@/lib/db/queries';
import { NextResponse } from 'next/server';

// GET /api/messages/[messageId]/areas - получить обласы где используется сообщение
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

    const areas = await getAreasForMessage({
      messageId: params.messageId,
      userId: session.user.id,
    });

    return NextResponse.json(areas);
  } catch (error) {
    console.error('Error getting areas for message:', error);
    return NextResponse.json(
      { error: 'Не удалось получить список облас' },
      { status: 500 },
    );
  }
}

// POST /api/messages/[messageId]/areas - добавить сообщение в обласу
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

    const { areaId, summary } = await request.json();

    if (!areaId) {
      return NextResponse.json(
        { error: 'Необходимо указать areaId' },
        { status: 400 },
      );
    }

    const result = await addMessageToArea({
      messageId: params.messageId,
      areaId,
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

// GET /api/messages/[messageId]/available-areas - получить доступные обласы для добавления
export async function getAvailableAreas(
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
    const allAreas = await listAreas({ userId: session.user.id });

    // Получаем обласы где уже есть это сообщение
    const messageAreas = await getAreasForMessage({
      messageId: params.messageId,
      userId: session.user.id,
    });

    const messageAreaIds = new Set(messageAreas.map((r) => r.area.id));

    // Фильтруем - показываем только те, где еще нет этого сообщения
    const availableAreas = allAreas.filter(
      (r) => !messageAreaIds.has(r.area.id),
    );

    return NextResponse.json(availableAreas);
  } catch (error) {
    console.error('Error getting available areas:', error);
    return NextResponse.json(
      { error: 'Не удалось получить список доступных облас' },
      { status: 500 },
    );
  }
}
