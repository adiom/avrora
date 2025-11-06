import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { db } from '@/lib/db/queries';
import { telegramLinkToken, user } from '@/lib/db/schema';
import { eq, and, gt, isNull } from 'drizzle-orm';

export async function POST(request: NextRequest) {
  try {
    const { token, telegramId } = await request.json();
    const database = db;

    if (!database) {
      console.error('Database connection is not configured');
      return NextResponse.json(
        { error: 'Database is not configured' },
        { status: 500 },
      );
    }

    if (!(token && telegramId)) {
      return NextResponse.json(
        { error: 'Токен и Telegram ID обязательны' },
        { status: 400 },
      );
    }

    // Находим токен
    const tokens = await database
      .select()
      .from(telegramLinkToken)
      .where(
        and(
          eq(telegramLinkToken.token, token),
          isNull(telegramLinkToken.usedAt),
          gt(telegramLinkToken.expiresAt, new Date()),
        ),
      );

    if (tokens.length === 0) {
      return NextResponse.json(
        { error: 'Недействительный или истёкший токен' },
        { status: 400 },
      );
    }

    const linkToken = tokens[0];

    // Проверяем, не привязан ли уже этот пользователь к другому Telegram
    const currentUser = await database
      .select()
      .from(user)
      .where(eq(user.id, linkToken.userId));

    if (currentUser.length > 0 && currentUser[0].telegramId) {
      return NextResponse.json(
        { error: 'Этот аккаунт уже привязан к другому Telegram' },
        { status: 400 },
      );
    }

    // Проверяем, не привязан ли уже этот Telegram ID к другому пользователю
    const existingUser = await database
      .select()
      .from(user)
      .where(eq(user.telegramId, telegramId));

    if (existingUser.length > 0) {
      return NextResponse.json(
        { error: 'Этот Telegram аккаунт уже привязан к другому профилю' },
        { status: 400 },
      );
    }

    // Обновляем пользователя
    await database
      .update(user)
      .set({ telegramId })
      .where(eq(user.id, linkToken.userId));

    // Помечаем токен как использованный
    await database
      .update(telegramLinkToken)
      .set({ usedAt: new Date(), telegramId })
      .where(eq(telegramLinkToken.id, linkToken.id));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Ошибка подтверждения привязки:', error);
    return NextResponse.json(
      { error: 'Внутренняя ошибка сервера' },
      { status: 500 },
    );
  }
}
