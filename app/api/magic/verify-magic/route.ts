import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { magicToken, user } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

// biome-ignore lint: Forbidden non-null assertion.
const client = postgres(process.env.POSTGRES_URL!);
const db = drizzle(client);

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const token = searchParams.get('token');

    if (!token) {
      return NextResponse.redirect(
        new URL('/login?error=invalid_token', request.url),
      );
    }

    // Поиск токена в БД
    const tokens = await db
      .select()
      .from(magicToken)
      .where(eq(magicToken.token, token))
      .limit(1);

    if (tokens.length === 0) {
      return NextResponse.redirect(
        new URL('/login?error=invalid_token', request.url),
      );
    }

    const [tokenRecord] = tokens;

    // Проверка срока действия
    if (tokenRecord.expiresAt < new Date()) {
      return NextResponse.redirect(
        new URL('/login?error=expired_token', request.url),
      );
    }

    // Проверка использования
    if (tokenRecord.used) {
      return NextResponse.redirect(
        new URL('/login?error=used_token', request.url),
      );
    }

    // Поиск или создание пользователя
    const users = await db
      .select()
      .from(user)
      .where(eq(user.email, tokenRecord.email))
      .limit(1);

    let userId: string;

    if (users.length === 0) {
      // Создание нового пользователя
      const newUsers = await db
        .insert(user)
        .values({
          email: tokenRecord.email,
          password: null, // Magic Link пользователи не имеют пароля
        })
        .returning({ id: user.id });

      userId = newUsers[0].id;
      console.log(
        'Создан новый пользователь через Magic Link:',
        tokenRecord.email,
      );
    } else {
      userId = users[0].id;
      console.log('Авторизация существующего пользователя:', tokenRecord.email);
    }

    // Помечаем токен как использованный
    await db
      .update(magicToken)
      .set({ used: true })
      .where(eq(magicToken.token, token));

    // Magic Link авторизация успешна - редирект с параметром для автоматического входа
    const redirectUrl = new URL('/login', request.url);
    redirectUrl.searchParams.set('magic_token', token);
    redirectUrl.searchParams.set('magic_email', tokenRecord.email);

    return NextResponse.redirect(redirectUrl);
  } catch (error) {
    console.error('Ошибка проверки magic link:', error);
    return NextResponse.redirect(
      new URL('/login?error=server_error', request.url),
    );
  }
}
