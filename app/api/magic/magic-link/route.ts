import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { magicToken } from '@/lib/db/schema';
import { eq, lt, and } from 'drizzle-orm';
import { randomBytes } from 'node:crypto';

// biome-ignore lint: Forbidden non-null assertion.
const client = postgres(process.env.POSTGRES_URL!);
const db = drizzle(client);

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json();
    console.log('[magic-link] входящий запрос', { email });

    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return NextResponse.json(
        { error: 'Некорректный email адрес' },
        { status: 400 },
      );
    }

    // Очистка старых неиспользованных токенов
    const deleteResult = await db
      .delete(magicToken)
      .where(
        and(eq(magicToken.email, email), lt(magicToken.expiresAt, new Date())),
      )
      .returning({ id: magicToken.id });
    console.log('[magic-link] удалены просроченные токены', {
      email,
      deletedCount: deleteResult.length,
    });

    // Генерация нового токена (8 цифр)
    const token = Math.floor(10000000 + Math.random() * 90000000).toString();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 минут

    // Сохранение токена в БД
    const inserted = await db
      .insert(magicToken)
      .values({ token, email, expiresAt })
      .returning({ id: magicToken.id, createdAt: magicToken.createdAt });
    console.log('[magic-link] создан токен', {
      email,
      tokenPreview: token.slice(0, 6) + '...',
    });

    const baseUrl =
      process.env.NEXT_PUBLIC_SITE_URL ||
      process.env.NEXTAUTH_URL ||
      'http://localhost:3000';
    const magicLink = `${baseUrl}/api/hi?token=${token}`;

    // В dev-режиме возвращаем ссылку в ответе
    if (process.env.NODE_ENV === 'development') {
      console.log('🔗 Magic Link для разработки:', magicLink);
      return NextResponse.json({
        success: true,
        message: 'Magic link создан (режим разработки)',
        magicLink,
      });
    }

    // В продакшене здесь должна быть отправка email
    // TODO: Добавить отправку email через транспорт (Resend, SendGrid и т.д.)
    console.log('📧 Отправка magic link на email:', email);
    console.log('🔗 Magic Link:', magicLink);

    return NextResponse.json({
      success: true,
      message: 'Magic link отправлен на ваш email',
    });
  } catch (error) {
    console.error('Ошибка создания magic link:', error);
    return NextResponse.json(
      { error: 'Внутренняя ошибка сервера' },
      { status: 500 },
    );
  }
}
