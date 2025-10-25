import { NextRequest, NextResponse } from 'next/server';
import { signIn } from '@/app/(auth)/auth';

export async function GET(request: NextRequest) {
  try {
    // Создаем гостевую сессию
    const result = await signIn('credentials', {
      email: `guest-${Date.now()}@guest.local`, // Уникальный email для гостя
      redirect: false,
    });

    if (result?.error) {
      return NextResponse.json(
        { error: 'Ошибка создания гостевой сессии' },
        { status: 500 },
      );
    }

    // Получаем redirect URL из параметров
    const url = new URL(request.url);
    const redirectUrl = url.searchParams.get('redirectUrl') || '/';

    return NextResponse.redirect(new URL(redirectUrl, request.url));
  } catch (error) {
    console.error('Ошибка гостевой аутентификации:', error);
    return NextResponse.json(
      { error: 'Внутренняя ошибка сервера' },
      { status: 500 },
    );
  }
}
