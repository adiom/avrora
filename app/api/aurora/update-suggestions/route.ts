import { type NextRequest, NextResponse } from 'next/server';
import { createSuggestionSet } from '@/lib/aurora-suggestions';

// Проверка авторизации (только для Авроры)
function isAuthorized(request: NextRequest): boolean {
  const authHeader = request.headers.get('authorization');
  const expectedToken = process.env.AURORA_API_TOKEN;

  if (!expectedToken) {
    console.error('AURORA_API_TOKEN не настроен');
    return false;
  }

  return authHeader === `Bearer ${expectedToken}`;
}

// Ежедневное обновление предложений
export async function POST(request: NextRequest) {
  try {
    // Проверяем авторизацию
    if (!isAuthorized(request)) {
      return NextResponse.json(
        { error: 'Неавторизованный доступ' },
        { status: 401 },
      );
    }

    const { suggestions } = await request.json();

    if (!(suggestions && Array.isArray(suggestions))) {
      return NextResponse.json(
        { error: 'Необходим массив предложений' },
        { status: 400 },
      );
    }

    // Валидация предложений
    for (const suggestion of suggestions) {
      if (!(suggestion.title && suggestion.label && suggestion.action)) {
        return NextResponse.json(
          {
            error: 'Каждое предложение должно содержать title, label и action',
          },
          { status: 400 },
        );
      }
    }

    // Создаем новый набор предложений
    const newSuggestions = await createSuggestionSet(suggestions);

    return NextResponse.json({
      message: 'Предложения успешно обновлены',
      count: newSuggestions.length,
      suggestions: newSuggestions,
    });
  } catch (error) {
    console.error('Ошибка обновления предложений:', error);
    return NextResponse.json(
      { error: 'Не удалось обновить предложения' },
      { status: 500 },
    );
  }
}

// Получить текущие предложения (для отладки)
export async function GET() {
  try {
    const { getActiveSuggestions } = await import('@/lib/aurora-suggestions');
    const suggestions = await getActiveSuggestions();

    return NextResponse.json({ suggestions });
  } catch (error) {
    console.error('Ошибка получения предложений:', error);
    return NextResponse.json(
      { error: 'Не удалось получить предложения' },
      { status: 500 },
    );
  }
}
