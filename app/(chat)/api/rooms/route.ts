'use server';

import { auth } from '@/app/(auth)/auth';
import type { NextRequest } from 'next/server';
import { createRoom, listRooms } from '@/lib/db/queries';

export async function GET() {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return Response.json({ rooms: [] });
    }

    const rooms = await listRooms({
      userId: session.user.id,
    });

    return Response.json({ rooms });
  } catch (error) {
    console.error('Не удалось получить комнаты', error);
    return Response.json(
      { message: 'Не удалось получить комнаты' },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return Response.json(
        { message: 'Требуется авторизация' },
        { status: 401 },
      );
    }

    const body = await request.json();
    const name = typeof body?.name === 'string' ? body.name.trim() : '';

    if (!name) {
      return Response.json(
        { message: 'Название комнаты обязательно' },
        { status: 400 },
      );
    }

    if (name.length > 128) {
      return Response.json(
        { message: 'Название должно быть короче 128 символов' },
        { status: 400 },
      );
    }

    const description =
      typeof body?.description === 'string'
        ? body.description.slice(0, 512)
        : undefined;
    const icon =
      typeof body?.icon === 'string' ? body.icon.slice(0, 32) : undefined;
    const color =
      typeof body?.color === 'string' ? body.color.slice(0, 16) : undefined;

    const room = await createRoom({
      userId: session.user.id,
      name,
      description,
      icon,
      color,
    });

    return Response.json({ room }, { status: 201 });
  } catch (error) {
    console.error('Не удалось создать комнату', error);
    return Response.json(
      { message: 'Не удалось создать комнату' },
      { status: 500 },
    );
  }
}
