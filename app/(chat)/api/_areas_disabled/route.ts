'use server';

import { auth } from '@/app/(auth)/auth';
import type { NextRequest } from 'next/server';
import { createArea, listAreas } from '@/lib/db/queries';

export async function GET() {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return Response.json({ areas: [] });
    }

    const areas = await listAreas({
      userId: session.user.id,
    });

    return Response.json({ areas });
  } catch (error) {
    console.error('Не удалось получить области', error);
    return Response.json(
      { message: 'Не удалось получить области' },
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
        { message: 'Название области обязательно' },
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

    const area = await createArea({
      userId: session.user.id,
      name,
      description,
      icon,
      color,
    });

    return Response.json({ area }, { status: 201 });
  } catch (error) {
    console.error('Не удалось создать область', error);
    return Response.json(
      { message: 'Не удалось создать область' },
      { status: 500 },
    );
  }
}
