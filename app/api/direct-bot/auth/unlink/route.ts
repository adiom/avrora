import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { auth } from '@/app/(auth)/auth';
import { db } from '@/lib/db/queries';
import { user } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

export async function POST(_request: NextRequest) {
  try {
    const session = await auth();
    const database = db;

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
    }

    if (!database) {
      console.error('Database connection is not configured');
      return NextResponse.json(
        { error: 'Database is not configured' },
        { status: 500 },
      );
    }

    // Отвязываем Telegram от пользователя
    await database
      .update(user)
      .set({ telegramId: null })
      .where(eq(user.id, session.user.id));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Ошибка отвязки Telegram:', error);
    return NextResponse.json(
      { error: 'Внутренняя ошибка сервера' },
      { status: 500 },
    );
  }
}
