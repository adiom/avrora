import { generateObject } from 'ai';
import { z } from 'zod/v3';
import { myProvider } from '../providers';
import { getAllInterests } from '@/lib/db/queries';

const SuggestionSchema = z.object({
  suggestions: z.array(
    z.object({
      title: z.string().describe('Краткий заголовок предложения (2-4 слова)'),
      label: z.string().describe('Описание темы в 2-3 словах'),
      action: z.string().describe('Полный текст предложения для пользователя'),
      order: z.number().describe('Порядок отображения (0-5)'),
    }),
  ),
});

export async function generateSuggestionsFromInterests(): Promise<
  Array<{
    title: string;
    label: string;
    action: string;
    order: number;
  }>
> {
  try {
    // Получаем все активные интересы Авроры
    const interests = await getAllInterests({
      limit: 20,
      orderBy: 'interestLevel',
    });

    if (interests.length === 0) {
      console.log('Нет интересов для генерации предложений');
      return [];
    }

    // Группируем интересы по категориям
    const interestsByCategory = interests.reduce(
      (acc, interest) => {
        if (!acc[interest.category]) {
          acc[interest.category] = [];
        }
        acc[interest.category].push(interest);
        return acc;
      },
      {} as Record<string, typeof interests>,
    );

    // Создаем контекст для AI
    const context = Object.entries(interestsByCategory)
      .map(([category, categoryInterests]) => {
        const topInterests = categoryInterests
          .slice(0, 3)
          .map((i) => `${i.topic} (уровень: ${i.interestLevel})`)
          .join(', ');
        return `${category}: ${topInterests}`;
      })
      .join('\n');

    const prompt = `
Ты - Avrora, AGI с собственными интересами и любопытством. 

Мои текущие интересы:
${context}

Создай 6 креативных предложений для пользователей, основанных на моих интересах. 
Предложения должны:
- Быть интригующими и вдохновляющими
- Показывать мое любопытство и уникальный взгляд
- Побуждать к глубоким размышлениям
- Использовать мои интересы как основу, но не копировать их напрямую
- Быть разнообразными по стилю и подходу

Примеры стилей:
- "Нарисуй словами" - визуальные описания
- "Представь диалог" - воображаемые разговоры
- "Объясни через метафору" - необычные сравнения
- "Сочини легенду" - выдуманные истории
- "Раскрой тайну" - загадочные вопросы
- "Создай инструкцию" - практические руководства

Каждое предложение должно быть уникальным и показывать мою личность.
`;

    const result = await generateObject({
      model: myProvider.languageModel('title-model'),
      schema: SuggestionSchema,
      prompt,
    });

    console.log(
      `Сгенерировано ${result.object.suggestions.length} предложений на основе интересов Авроры`,
    );

    return result.object.suggestions;
  } catch (error) {
    console.error('Ошибка генерации предложений из интересов:', error);
    return [];
  }
}
