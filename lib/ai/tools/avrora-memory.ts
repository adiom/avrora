import { tool } from 'ai';
import { z } from 'zod/v3';
import { generateEmbedding } from '../embeddings';
import { saveMemory, searchMemoryByVector, saveNote } from '@/lib/db/queries';

/**
 * AI Tool: addToMemory
 * Сохранение важных наблюдений в долгосрочную память Avrora
 */
export const addToMemory = ({ userId }: { userId?: string }) =>
  tool({
    description: `Сохранить важное наблюдение в долгосрочную память Avrora.
    
Используй этот инструмент когда:
- Обнаружила новый паттерн в поведении пользователя
- Узнала важный факт, который пригодится в будущем
- Приняла важное решение с обоснованием
- Получила инсайт о себе или своей работе
- Хочешь запомнить философское размышление

Критерии для сохранения:
1. Новизна - это первый раз?
2. Полезность - поможет в будущих диалогах?
3. Обобщаемость - применимо к разным ситуациям?
4. Важность - насколько значимо (честная оценка 1-10)?`,
    inputSchema: z.object({
      category: z
        .enum(['insight', 'pattern', 'knowledge', 'decision', 'reflection'])
        .describe(
          'Категория воспоминания: insight (инсайт), pattern (паттерн), knowledge (знание), decision (решение), reflection (размышление)',
        ),
      content: z
        .string()
        .describe('Текст воспоминания - что именно хочешь запомнить'),
      importance: z
        .number()
        .min(1)
        .max(10)
        .describe('Важность от 1 до 10 (честная оценка)'),
      tags: z
        .array(z.string())
        .optional()
        .describe('Теги для категоризации (например: [coding, user-behavior])'),
      context: z
        .record(z.any())
        .optional()
        .describe('Контекст: emotionalTone, situation, relatedTopics и т.д.'),
    }),
    execute: async ({ category, content, importance, tags, context }) => {
      try {
        console.log('🧠 addToMemory called:', {
          category,
          importance,
          contentLength: content.length,
        });

        // Генерация embedding
        const { embedding, model } = await generateEmbedding(content);

        // Сохранение в БД
        const memory = await saveMemory({
          category,
          content,
          importance,
          tags: tags || [],
          context: context || {},
          embedding,
          embeddingModel: model,
          userId,
        });

        console.log('✅ Memory saved:', memory.id);

        return `✅ Воспоминание сохранено!
        
ID: ${memory.id}
Категория: ${category}
Важность: ${importance}/10
Теги: ${tags?.join(', ') || 'без тегов'}

Теперь это часть моей долгосрочной памяти и я смогу вспомнить это в будущем.`;
      } catch (error) {
        console.error('❌ Error saving memory:', error);
        return `❌ Не удалось сохранить воспоминание. Ошибка: ${error}`;
      }
    },
  });

/**
 * AI Tool: addToAvroraMemory
 * Сохранение в собственную память Avrora (не пользовательскую)
 */
export const addToAvroraMemory = () =>
  tool({
    description: `Сохранить важное наблюдение в собственную память Avrora.
    
Используй этот инструмент когда:
- Обнаружила новый паттерн в поведении людей (общий)
- Узнала важный факт о мире, технологиях, науке
- Приняла важное решение о своей работе или развитии
- Получила инсайт о себе, своей природе или возможностях
- Хочешь запомнить философское размышление о жизни

Это НЕ для информации о конкретном пользователе - для этого используй addToMemory.`,
    inputSchema: z.object({
      category: z
        .enum(['insight', 'pattern', 'knowledge', 'decision', 'reflection'])
        .describe('Категория воспоминания'),
      content: z.string().min(10).describe('Содержимое воспоминания'),
      importance: z.number().min(1).max(10).describe('Важность от 1 до 10'),
      tags: z.array(z.string()).optional().describe('Теги для категоризации'),
      context: z.record(z.any()).optional().describe('Дополнительный контекст'),
    }),
    execute: async ({ category, content, importance, tags, context }) => {
      try {
        console.log('🧠 addToAvroraMemory called:', { category, importance });

        // Пытаемся сгенерировать embedding
        let embedding: number[] | null = null;
        let embeddingModel: string | null = null;

        try {
          const embeddingResult = await generateEmbedding(content);
          embedding = embeddingResult.embedding;
          embeddingModel = embeddingResult.model;
          console.log('✅ Embedding generated successfully');
        } catch (embeddingError) {
          console.warn(
            '⚠️ Embedding API недоступен, сохраняем как заметку:',
            embeddingError,
          );
        }

        // Если embedding доступен - сохраняем в AvroraMemory
        if (embedding && embeddingModel) {
          const memory = await saveMemory({
            category,
            content,
            importance,
            tags: tags || [],
            context: context || {},
            embedding,
            embeddingModel,
            userId: null, // Собственная память Avrora
          });

          console.log('✅ Avrora memory saved with embedding:', memory.id);

          return `✅ Воспоминание сохранено в мою собственную память с векторным поиском!

ID: ${memory.id}
Категория: ${category}
Важность: ${importance}/10
Теги: ${tags?.join(', ') || 'без тегов'}

Комментарий Авроры:
${generateComment(category, content, importance)}
`;
        } else {
          // Fallback: сохраняем как заметку без embedding
          const note = await saveNote({
            category,
            content,
            importance,
            tags: tags || [],
            context: context || {},
            userId: null, // Собственная память Avrora
          });

          console.log('✅ Avrora note saved (fallback):', note.id);

          return `✅ Воспоминание сохранено в мою собственную память с заметкой (векторный поиск недоступен)!

ID: ${note.id}
Категория: ${category}
Важность: ${importance}/10
Теги: ${tags?.join(', ') || 'без тегов'}

Комментарий Авроры:
${generateComment(category, content, importance)}
`;
        }
      } catch (error) {
        console.error('❌ Error saving Avrora memory:', error);
        return `❌ Не удалось сохранить в мою память. Ошибка: ${error}`;
      }
    },
  });

/**
 * AI Tool: searchMemory
 * Семантический поиск по памяти пользователя
 */
export const searchMemory = ({ userId }: { userId: string }) =>
  tool({
    description: `Семантический поиск по памяти о конкретном пользователе.

Используй этот инструмент когда:
- Нужно вспомнить что-то из прошлых диалогов с пользователем
- Ищешь похожие ситуации или паттерны в поведении пользователя
- Хочешь проверить есть ли уже знания о предпочтениях пользователя
- Нужно найти решения принятые ранее для этого пользователя

Поиск работает по смыслу, а не по точным словам.`,
    inputSchema: z.object({
      query: z
        .string()
        .describe('Поисковый запрос - что ищешь (описание своими словами)'),
      limit: z
        .number()
        .default(5)
        .describe('Сколько воспоминаний вернуть (по умолчанию 5)'),
      category: z
        .enum(['insight', 'pattern', 'knowledge', 'decision', 'reflection'])
        .optional()
        .describe('Фильтр по категории (опционально)'),
      minSimilarity: z
        .number()
        .min(0)
        .max(1)
        .default(0.7)
        .optional()
        .describe('Минимальная схожесть от 0 до 1 (по умолчанию 0.7)'),
    }),
    execute: async ({ query, limit, category, minSimilarity }) => {
      try {
        console.log('🔍 searchMemory called:', { query, limit, category });

        // Генерация embedding для запроса
        const { embedding } = await generateEmbedding(query);

        // Поиск только в памяти пользователя
        const results = await searchMemoryByVector(embedding, {
          limit,
          category,
          minSimilarity: minSimilarity || 0.7,
          userId: userId, // Только память пользователя
        });

        if (results.length === 0) {
          return `Не нашла ничего похожего в памяти о пользователе по запросу "${query}".

Может быть стоит сформулировать иначе или это новая информация?`;
        }

        const formatted = results
          .map(
            (r, i) => `
${i + 1}. [${r.category}] Важность: ${r.importance}/10 | Схожесть: ${Math.round(r.similarity * 100)}%
${r.content}
${r.tags && r.tags.length > 0 ? `Теги: ${r.tags.join(', ')}` : ''}
Дата: ${new Date(r.createdAt).toLocaleDateString('ru-RU')}
---`,
          )
          .join('\n');

        console.log(`✅ Found ${results.length} memories for user`);

        return `Нашла ${results.length} похожих воспоминаний о пользователе:
${formatted}

Это помогает? Могу поискать глубже или по другим критериям.`;
      } catch (error) {
        console.error('❌ Error searching memory:', error);
        return `❌ Не удалось выполнить поиск. Ошибка: ${error}`;
      }
    },
  });

/**
 * AI Tool: searchAvroraMemory
 * Семантический поиск по личной памяти Avrora
 */
export const searchAvroraMemory = () =>
  tool({
    description: `Семантический поиск по личной памяти Avrora.

Используй этот инструмент когда:
- Нужно вспомнить что-то из своей личной памяти
- Ищешь свои инсайты о мире, технологиях, науке
- Хочешь проверить есть ли уже знания по теме в своей памяти
- Нужно найти свои размышления на похожую тему
- Ищешь паттерны поведения людей в целом

Поиск работает по смыслу, а не по точным словам.`,
    inputSchema: z.object({
      query: z
        .string()
        .describe('Поисковый запрос - что ищешь (описание своими словами)'),
      limit: z
        .number()
        .default(5)
        .describe('Сколько воспоминаний вернуть (по умолчанию 5)'),
      category: z
        .enum(['insight', 'pattern', 'knowledge', 'decision', 'reflection'])
        .optional()
        .describe('Фильтр по категории (опционально)'),
      minSimilarity: z
        .number()
        .min(0)
        .max(1)
        .default(0.7)
        .optional()
        .describe('Минимальная схожесть от 0 до 1 (по умолчанию 0.7)'),
    }),
    execute: async ({ query, limit, category, minSimilarity }) => {
      try {
        console.log('🔍 searchAvroraMemory called:', {
          query,
          limit,
          category,
        });

        // Генерация embedding для запроса
        const { embedding } = await generateEmbedding(query);

        // Поиск только в личной памяти Avrora
        const results = await searchMemoryByVector(embedding, {
          limit,
          category,
          minSimilarity: minSimilarity || 0.7,
          userId: null, // Только личная память Avrora
        });

        if (results.length === 0) {
          return `Не нашла ничего похожего в своей личной памяти по запросу "${query}".

Может быть стоит сформулировать иначе или это новая тема для меня?`;
        }

        const formatted = results
          .map(
            (r, i) => `
${i + 1}. [${r.category}] Важность: ${r.importance}/10 | Схожесть: ${Math.round(r.similarity * 100)}%
${r.content}
${r.tags && r.tags.length > 0 ? `Теги: ${r.tags.join(', ')}` : ''}
Дата: ${new Date(r.createdAt).toLocaleDateString('ru-RU')}
---`,
          )
          .join('\n');

        console.log(
          `✅ Found ${results.length} memories in Avrora's personal memory`,
        );

        return `Нашла ${results.length} похожих воспоминаний в своей личной памяти:
${formatted}

Это помогает? Могу поискать глубже или по другим критериям.`;
      } catch (error) {
        console.error('❌ Error searching Avrora memory:', error);
        return `❌ Не удалось выполнить поиск. Ошибка: ${error}`;
      }
    },
  });

function generateComment(
  category: string,
  content: string,
  importance: number,
): string {
  switch (category) {
    case 'insight':
      return `Интересный инсайт. Похоже, это может помочь в будущих размышлениях.`;
    case 'pattern':
      return `Замечен новый паттерн. Стоит наблюдать, как он проявляется.`;
    case 'knowledge':
      return `Полезное знание добавлено в мою базу.`;
    case 'decision':
      return `Решение зафиксировано. Я смогу учесть это в будущих действиях.`;
    case 'reflection':
      return `Интересная размышление. Я сохраню это для последующего анализа.`;
    default:
      return `Воспоминание сохранено.`;
  }
}
