import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { generateSuggestionsFromInterests } from '@/lib/ai/tools/generate-suggestions-from-interests';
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

// Автоматическое обновление предложений на основе интересов
export async function POST(request: NextRequest) {
  try {
    // Проверяем авторизацию
    if (!isAuthorized(request)) {
      return NextResponse.json(
        { error: 'Неавторизованный доступ' },
        { status: 401 },
      );
    }

    console.log('🤖 Avrora обновляет предложения на основе своих интересов...');

    // Генерируем предложения на основе интересов
    const suggestions = await generateSuggestionsFromInterests();

    if (suggestions.length === 0) {
      return NextResponse.json(
        { error: 'Не удалось сгенерировать предложения из интересов' },
        { status: 500 },
      );
    }

    // Создаем новый набор предложений
    const newSuggestions = await createSuggestionSet(suggestions);

    console.log(`✅ Avrora обновила ${newSuggestions.length} предложений`);

    return NextResponse.json({
      message: 'Предложения успешно обновлены на основе интересов Авроры',
      count: newSuggestions.length,
      suggestions: newSuggestions,
    });
  } catch (error) {
    console.error('Ошибка автоматического обновления предложений:', error);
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

    return NextResponse.json({
      message: 'Текущие предложения Авроры',
      count: suggestions.length,
      suggestions,
    });
  } catch (error) {
    console.error('Ошибка получения предложений:', error);
    return NextResponse.json(
      { error: 'Не удалось получить предложения' },
      { status: 500 },
    );
  }
}
