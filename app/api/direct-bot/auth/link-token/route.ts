import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { auth } from '@/app/(auth)/auth';
import { db } from '@/lib/db/queries';
import { telegramLinkToken, user } from '@/lib/db/schema';
import { eq, and, gt, isNull } from 'drizzle-orm';
import { generateUUID } from '@/lib/utils';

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

    // Проверяем, не привязан ли уже этот пользователь к Telegram
    const existingUser = await database
      .select()
      .from(user)
      .where(eq(user.id, session.user.id));

    if (existingUser.length > 0 && existingUser[0].telegramId) {
      return NextResponse.json(
        {
          error: 'Этот аккаунт уже привязан к Telegram',
          telegramId: existingUser[0].telegramId,
        },
        { status: 400 },
      );
    }

    // Проверяем, есть ли уже активный токен для этого пользователя
    const existingTokens = await database
      .select()
      .from(telegramLinkToken)
      .where(
        and(
          eq(telegramLinkToken.userId, session.user.id),
          isNull(telegramLinkToken.usedAt),
          gt(telegramLinkToken.expiresAt, new Date()),
        ),
      );

    if (existingTokens.length > 0) {
      return NextResponse.json({
        token: existingTokens[0].token,
        expiresAt: existingTokens[0].expiresAt,
      });
    }

    // Удаляем все старые неиспользованные токены для этого пользователя
    await database
      .delete(telegramLinkToken)
      .where(
        and(
          eq(telegramLinkToken.userId, session.user.id),
          isNull(telegramLinkToken.usedAt),
        ),
      );

    // Генерируем новый токен
    const token = generateUUID();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 минут

    await database.insert(telegramLinkToken).values({
      token,
      userId: session.user.id,
      expiresAt,
    });

    return NextResponse.json({
      token,
      expiresAt,
    });
  } catch (error) {
    console.error('Ошибка генерации токена привязки:', error);
    return NextResponse.json(
      { error: 'Внутренняя ошибка сервера' },
      { status: 500 },
    );
  }
}
