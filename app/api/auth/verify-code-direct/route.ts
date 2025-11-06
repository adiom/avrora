import { type NextRequest, NextResponse } from 'next/server';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { magicToken, user } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { signIn } from '@/app/(auth)/auth';

if (!process.env.POSTGRES_URL) {
  throw new Error('POSTGRES_URL environment variable is not set');
}

const client = postgres(process.env.POSTGRES_URL);
const db = drizzle(client);

export async function POST(request: NextRequest) {
  try {
    const { email, code } = await request.json();

    if (!(email && code)) {
      return NextResponse.json(
        { error: 'Email и код обязательны' },
        { status: 400 },
      );
    }

    // Находим токен в БД
    const tokens = await db
      .select()
      .from(magicToken)
      .where(eq(magicToken.token, code))
      .limit(1);

    if (tokens.length === 0) {
      return NextResponse.json({ error: 'Неверный код' }, { status: 401 });
    }

    const [tokenRecord] = tokens;

    // Проверяем срок действия
    if (tokenRecord.expiresAt < new Date()) {
      return NextResponse.json({ error: 'Код истек' }, { status: 401 });
    }

    // Проверяем использование
    if (tokenRecord.used) {
      return NextResponse.json(
        { error: 'Код уже использован' },
        { status: 401 },
      );
    }

    // Проверяем email
    if (tokenRecord.email !== email) {
      return NextResponse.json(
        { error: 'Код не для этого email' },
        { status: 401 },
      );
    }

    // Создаем пользователя если не существует
    const users = await db
      .select()
      .from(user)
      .where(eq(user.email, email))
      .limit(1);

    let _userId: string;

    if (users.length === 0) {
      const newUsers = await db
        .insert(user)
        .values({ email })
        .returning({ id: user.id });
      _userId = newUsers[0].id;
    } else {
      _userId = users[0].id;
    }

    // Помечаем токен как использованный
    await db
      .update(magicToken)
      .set({ used: true })
      .where(eq(magicToken.token, code));

    // Авторизуем пользователя
    const result = await signIn('credentials', {
      email,
      redirect: false,
    });

    if (result?.error) {
      return NextResponse.json(
        { error: 'Ошибка авторизации' },
        { status: 500 },
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Успешный вход',
    });
  } catch (error) {
    console.error('Ошибка верификации кода:', error);
    return NextResponse.json(
      { error: 'Внутренняя ошибка сервера' },
      { status: 500 },
    );
  }
}
