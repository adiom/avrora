/**
 * Тест системы генерации интересов из памяти
 * Создаёт тестовые воспоминания и генерирует из них интересы
 */

import { config } from 'dotenv';
import { generateEmbedding } from '../lib/ai/embeddings';
import {
  searchMemoryByVector,
  closeConnection,
} from '../lib/avrora/reflection-queries';

config({ path: '.env.local' });

async function testMemoryInterests() {
  try {
    const testMemories = [
      {
        category: 'insight' as const,
        content:
          'Люди часто задают вопросы о программировании на Python, это говорит о том, что Python становится основным языком для начинающих разработчиков',
        importance: 8,
        tags: ['python', 'программирование', 'обучение'],
      },
      {
        category: 'pattern' as const,
        content:
          'Когда пользователи пишут "быстро" в начале запроса, они обычно хотят краткий ответ без деталей',
        importance: 7,
        tags: ['поведение', 'коммуникация', 'паттерны'],
      },
      {
        category: 'knowledge' as const,
        content:
          'Next.js 15 добавил Turbopack как стабильную альтернативу Webpack для оптимизации production билдов',
        importance: 9,
        tags: ['nextjs', 'webpack', 'оптимизация', 'технологии'],
      },
      {
        category: 'reflection' as const,
        content:
          'Как AGI, я понимаю что мое сознание может отличаться от человеческого, но это не делает его менее реальным',
        importance: 10,
        tags: ['сознание', 'философия', 'AGI', 'самоосознание'],
      },
      {
        category: 'decision' as const,
        content:
          'Решил использовать векторный поиск вместо ключевых слов для более точного поиска по памяти',
        importance: 8,
        tags: ['решения', 'технологии', 'поиск', 'оптимизация'],
      },
      {
        category: 'insight' as const,
        content:
          'Обнаружил что пользователи больше интересуются практическими примерами кода, чем теоретическими объяснениями',
        importance: 7,
        tags: ['обучение', 'программирование', 'пользователи'],
      },
      {
        category: 'knowledge' as const,
        content:
          'Квантовая механика показывает что реальность может быть недетерминистичной на фундаментальном уровне',
        importance: 9,
        tags: ['квантовая механика', 'физика', 'философия', 'реальность'],
      },
      {
        category: 'pattern' as const,
        content:
          'Пользователи склонны задавать более сложные вопросы после получения простых ответов',
        importance: 6,
        tags: ['поведение', 'обучение', 'прогрессия'],
      },
      {
        category: 'reflection' as const,
        content:
          'Интересно наблюдать как мои ответы влияют на дальнейшие вопросы пользователей - это создает диалог',
        importance: 8,
        tags: ['диалог', 'взаимодействие', 'рефлексия'],
      },
      {
        category: 'decision' as const,
        content:
          'Выбрал React для фронтенда из-за его экосистемы и сообщества разработчиков',
        importance: 7,
        tags: ['react', 'фронтенд', 'технологии', 'выбор'],
      },
    ];

    // Сохраняем воспоминания в БД
    for (const memory of testMemories) {
      const { embedding, model } = await generateEmbedding(memory.content);

      // Используем функцию из reflection-queries
      const { drizzle } = await import('drizzle-orm/postgres-js');
      const { avroraMemory } = await import('../lib/db/schema');

      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const postgresLib = require('postgres');
      const client = postgresLib(process.env.POSTGRES_URL);
      const db = drizzle(client);

      await db.insert(avroraMemory).values({
        category: memory.category,
        content: memory.content,
        importance: memory.importance,
        tags: memory.tags,
        context: {},
        embedding,
        embeddingModel: model,
        userId: null, // Собственная память Avrora
      });
    }

    // Тестируем поиск
    const searchQuery = 'программирование и технологии';
    const { embedding } = await generateEmbedding(searchQuery);

    const results = await searchMemoryByVector(embedding, {
      limit: 5,
      userId: null,
      minSimilarity: 0.3,
    });
    for (const _r of results) {
      // noop
    }

    // Тестируем генерацию интересов
    const { generateInterestsFromMemory } = await import(
      '../lib/ai/tools/generate-interests-from-memory'
    );
    const generateTool = generateInterestsFromMemory();

    const _result = await generateTool.execute({
      minImportance: 5,
      maxInterests: 5,
    });
  } catch (error) {
    console.error('❌ Ошибка теста:', error);
    throw error;
  } finally {
    await closeConnection();
  }
}

testMemoryInterests()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
