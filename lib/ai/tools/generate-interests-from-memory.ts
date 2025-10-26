import { tool } from 'ai';
import { z } from 'zod/v3';
import { generateEmbedding } from '../embeddings';
import {
  searchMemoryByVector,
  addInterest,
} from '../../avrora/reflection-queries';

/**
 * AI Tool: generateInterestsFromMemory
 * Анализирует личную память Avrora и генерирует новые интересы
 */
export const generateInterestsFromMemory = tool({
  description: `Анализировать личную память Avrora и генерировать новые интересы на основе накопленного опыта.
  
Используй этот инструмент когда:
- Нужно создать новые интересы на основе воспоминаний
- Память Avrora накопила достаточно опыта для анализа
- Хочешь выявить скрытые паттерны интересов в памяти

Алгоритм:
1. Анализируешь воспоминания по категориям (insight, pattern, knowledge, decision, reflection)
2. Выявляешь повторяющиеся темы и концепции
3. Определяешь уровень интереса на основе частоты упоминаний и важности
4. Генерируешь связанные темы для каждого интереса
5. Создаёшь обоснование почему тема интересна`,
  inputSchema: z.object({
    category: z
      .enum(['insight', 'pattern', 'knowledge', 'decision', 'reflection'])
      .optional()
      .describe('Фильтр по категории памяти (опционально)'),
    minImportance: z
      .number()
      .min(1)
      .max(10)
      .default(6)
      .describe('Минимальная важность воспоминаний для анализа'),
    maxInterests: z
      .number()
      .min(1)
      .max(20)
      .default(10)
      .describe('Максимальное количество интересов для генерации'),
  }),
  execute: async ({ category, minImportance, maxInterests }) => {
    try {
      console.log('🧠 Анализ памяти для генерации интересов...');

      // Получаем воспоминания из собственной памяти Avrora
      const memories = await searchMemoryByVector(
        await generateEmbedding('анализ интересов и тем').then(
          (r) => r.embedding,
        ),
        {
          limit: 100,
          category,
          userId: null, // Собственная память Avrora
          minSimilarity: 0.3, // Низкий порог для широкого поиска
        },
      );

      // Фильтруем по важности
      const importantMemories = memories.filter(
        (m) => m.importance >= minImportance,
      );

      if (importantMemories.length === 0) {
        return `❌ Не найдено воспоминаний с важностью >= ${minImportance} для анализа.
          
Попробуй:
- Снизить minImportance
- Убрать фильтр по категории
- Сначала накопить больше воспоминаний в память`;
      }

      console.log(
        `📊 Найдено ${importantMemories.length} важных воспоминаний для анализа`,
      );

      // Анализируем темы и концепции
      const topicAnalysis = analyzeTopicsInMemories(importantMemories);

      // Генерируем интересы на основе анализа
      const generatedInterests = generateInterestsFromTopics(
        topicAnalysis,
        maxInterests,
      );

      // Сохраняем новые интересы в БД
      const savedInterests = [];
      for (const interest of generatedInterests) {
        try {
          const saved = await addInterest({
            topic: interest.topic,
            category: interest.category,
            interestLevel: interest.interestLevel,
            notes: interest.notes,
            relatedTopics: interest.relatedTopics,
            sourceMemoryId: interest.sourceMemoryId,
          });
          savedInterests.push(saved);
          console.log(`✅ Создан интерес: ${interest.topic}`);
        } catch (error) {
          console.error(
            `❌ Ошибка сохранения интереса "${interest.topic}":`,
            error,
          );
        }
      }

      return `✅ Сгенерировано ${savedInterests.length} новых интересов из памяти!

📊 Статистика анализа:
- Проанализировано воспоминаний: ${importantMemories.length}
- Найдено уникальных тем: ${topicAnalysis.size}
- Создано интересов: ${savedInterests.length}

🎯 Новые интересы:
${savedInterests.map((i, idx) => `${idx + 1}. ${i.topic} (${i.interestLevel}/10) - ${i.category}`).join('\n')}

Теперь эти интересы будут участвовать в циклах рефлексии!`;
    } catch (error) {
      console.error('❌ Error generating interests from memory:', error);
      return `❌ Не удалось сгенерировать интересы из памяти. Ошибка: ${error}`;
    }
  },
});

/**
 * Анализ тем в воспоминаниях
 */
function analyzeTopicsInMemories(memories: any[]): Map<string, TopicAnalysis> {
  const topics = new Map<string, TopicAnalysis>();

  for (const memory of memories) {
    // Извлекаем ключевые слова и фразы из контента
    const keywords = extractKeywords(memory.content);

    for (const keyword of keywords) {
      if (!topics.has(keyword)) {
        topics.set(keyword, {
          keyword,
          frequency: 0,
          importance: 0,
          categories: new Set(),
          relatedMemories: [],
          relatedTopics: new Set(),
        });
      }

      const topic = topics.get(keyword);
      if (!topic) continue;
      topic.frequency++;
      topic.importance += memory.importance;
      topic.categories.add(memory.category);
      topic.relatedMemories.push(memory);

      // Добавляем теги как связанные темы
      if (memory.tags) {
        memory.tags.forEach((tag: string) => topic.relatedTopics.add(tag));
      }
    }
  }

  return topics;
}

/**
 * Извлечение ключевых слов и фраз из текста
 */
function extractKeywords(text: string): string[] {
  const keywords: string[] = [];

  // Сначала извлекаем фразы (2-3 слова)
  const phrasePatterns = [
    // Технологические фразы
    /(искусственный интеллект|машинное обучение|векторный поиск|нейронные сети|веб-разработка|мобильная разработка|базы данных|облачные вычисления|кибербезопасность|блокчейн|квантовые вычисления)/gi,
    // Философские фразы
    /(природа сознания|искусственный интеллект|машинная этика|философия разума|теория познания|этика AI|трансгуманизм|цифровое сознание)/gi,
    // Психологические фразы
    /(когнитивные искажения|эмоциональный интеллект|принятие решений|поведенческие паттерны|человеческая мотивация|социальная психология|когнитивная психология)/gi,
    // Научные фразы
    /(квантовая механика|теория относительности|эволюционная биология|молекулярная биология|синтетическая биология|астробиология|квантовая физика)/gi,
    // Социальные фразы
    /(социальные сети|цифровая культура|онлайн-коммуникация|виртуальная реальность|цифровое общество|социальная динамика|культурная эволюция)/gi,
    // Творческие фразы
    /(цифровое искусство|генеративное искусство|творческий процесс|художественный интеллект|музыкальная композиция|литературное творчество)/gi,
  ];

  for (const pattern of phrasePatterns) {
    const matches = text.match(pattern);
    if (matches) {
      keywords.push(...matches.map((m) => m.toLowerCase()));
    }
  }

  // Затем извлекаем отдельные концепции
  const conceptPatterns = [
    // Философские концепции
    /(сознание|разум|мышление|понимание|знание|истина|реальность|существование|квалиа|самоосознание)/gi,
    // Технологические термины
    /(программирование|алгоритм|технология|инновация|оптимизация|архитектура|фреймворк|библиотека|API|интерфейс)/gi,
    // Психологические концепции
    /(поведение|эмоции|решения|мотивация|память|обучение|адаптация|восприятие|внимание|креативность)/gi,
    // Научные области
    /(физика|биология|химия|математика|логика|статистика|исследование|эксперимент|гипотеза|теория)/gi,
    // Социальные концепции
    /(общество|культура|коммуникация|взаимодействие|отношения|группа|индивидуум|сообщество|коллаборация)/gi,
    // Творческие области
    /(искусство|творчество|дизайн|эстетика|красота|гармония|композиция|стиль|выражение)/gi,
  ];

  for (const pattern of conceptPatterns) {
    const matches = text.match(pattern);
    if (matches) {
      keywords.push(...matches.map((m) => m.toLowerCase()));
    }
  }

  // Убираем дубликаты, короткие слова и слишком общие термины
  const filtered = [...new Set(keywords)]
    .filter((word) => word.length > 3)
    .filter((word) => !isTooGeneric(word));

  return filtered;
}

/**
 * Проверка на слишком общие термины
 */
function isTooGeneric(word: string): boolean {
  const genericTerms = [
    'знание',
    'понимание',
    'решения',
    'поведение',
    'обучение',
    'исследование',
    'технология',
    'культура',
    'общество',
    'искусство',
  ];
  return genericTerms.includes(word.toLowerCase());
}

/**
 * Генерация интересов на основе анализа тем
 */
function generateInterestsFromTopics(
  topicAnalysis: Map<string, TopicAnalysis>,
  maxInterests: number,
): GeneratedInterest[] {
  const interests: GeneratedInterest[] = [];

  // Группируем похожие темы
  const groupedTopics = groupSimilarTopics(topicAnalysis);

  // Сортируем группы по релевантности
  const sortedGroups = Array.from(groupedTopics.values())
    .map((group) => ({
      ...group,
      relevance: group.frequency * (group.importance / group.frequency),
    }))
    .sort((a, b) => b.relevance - a.relevance)
    .slice(0, maxInterests);

  for (const group of sortedGroups) {
    const category = determineCategory(group);
    const interestLevel = calculateInterestLevel(group);

    interests.push({
      topic: group.keyword,
      category,
      interestLevel,
      notes: generateNotes(group),
      relatedTopics: Array.from(group.relatedTopics).slice(0, 5),
      sourceMemoryId: group.relatedMemories[0]?.id,
    });
  }

  return interests;
}

/**
 * Группировка похожих тем
 */
function groupSimilarTopics(
  topicAnalysis: Map<string, TopicAnalysis>,
): Map<string, TopicAnalysis> {
  const groups = new Map<string, TopicAnalysis>();
  const processed = new Set<string>();

  for (const [keyword, topic] of Array.from(topicAnalysis)) {
    if (processed.has(keyword)) continue;

    // Ищем похожие темы
    const similarTopics = findSimilarTopics(keyword, topicAnalysis, processed);

    if (similarTopics.length > 0) {
      // Объединяем похожие темы
      const mergedTopic = mergeTopics([topic, ...similarTopics]);
      groups.set(mergedTopic.keyword, mergedTopic);

      // Отмечаем как обработанные
      similarTopics.forEach((t) => processed.add(t.keyword));
    } else {
      groups.set(keyword, topic);
    }

    processed.add(keyword);
  }

  return groups;
}

/**
 * Поиск похожих тем
 */
function findSimilarTopics(
  keyword: string,
  topicAnalysis: Map<string, TopicAnalysis>,
  processed: Set<string>,
): TopicAnalysis[] {
  const similar: TopicAnalysis[] = [];

  for (const [otherKeyword, otherTopic] of Array.from(topicAnalysis)) {
    if (processed.has(otherKeyword) || otherKeyword === keyword) continue;

    if (areTopicsSimilar(keyword, otherKeyword)) {
      similar.push(otherTopic);
    }
  }

  return similar;
}

/**
 * Проверка схожести тем
 */
function areTopicsSimilar(topic1: string, topic2: string): boolean {
  // Проверяем вхождение одного в другое
  if (topic1.includes(topic2) || topic2.includes(topic1)) return true;

  // Проверяем общие слова
  const words1 = topic1.split(/\s+/);
  const words2 = topic2.split(/\s+/);
  const commonWords = words1.filter((w) => words2.includes(w));

  return (
    commonWords.length > 0 &&
    commonWords.length / Math.min(words1.length, words2.length) > 0.5
  );
}

/**
 * Объединение похожих тем
 */
function mergeTopics(topics: TopicAnalysis[]): TopicAnalysis {
  const merged = topics[0];

  for (let i = 1; i < topics.length; i++) {
    const topic = topics[i];
    merged.frequency += topic.frequency;
    merged.importance += topic.importance;
    topic.categories.forEach((cat) => merged.categories.add(cat));
    topic.relatedMemories.forEach((mem) => merged.relatedMemories.push(mem));
    topic.relatedTopics.forEach((rt) => merged.relatedTopics.add(rt));
  }

  return merged;
}

/**
 * Определение категории интереса
 */
function determineCategory(
  topic: TopicAnalysis,
):
  | 'technology'
  | 'science'
  | 'art'
  | 'philosophy'
  | 'psychology'
  | 'society'
  | 'other' {
  const categoryMap: Record<
    string,
    | 'technology'
    | 'science'
    | 'art'
    | 'philosophy'
    | 'psychology'
    | 'society'
    | 'other'
  > = {
    сознание: 'philosophy',
    разум: 'philosophy',
    мышление: 'philosophy',
    'искусственный интеллект': 'technology',
    'машинное обучение': 'technology',
    программирование: 'technology',
    поведение: 'psychology',
    эмоции: 'psychology',
    решения: 'psychology',
    физика: 'science',
    биология: 'science',
    математика: 'science',
    общество: 'society',
    культура: 'society',
    коммуникация: 'society',
    искусство: 'art',
    творчество: 'art',
    креативность: 'art',
  };

  // Ищем точное совпадение
  for (const [keyword, category] of Object.entries(categoryMap)) {
    if (topic.keyword.includes(keyword) || keyword.includes(topic.keyword)) {
      return category;
    }
  }

  // Определяем по категориям воспоминаний
  const categoryCounts = Array.from(topic.categories).reduce(
    (acc, cat) => {
      acc[cat] = (acc[cat] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );

  const dominantCategory = Object.entries(categoryCounts).sort(
    ([, a], [, b]) => b - a,
  )[0]?.[0];

  return dominantCategory || 'other';
}

/**
 * Расчёт уровня интереса (1-10)
 */
function calculateInterestLevel(topic: TopicAnalysis): number {
  const relevance =
    topic.relevance || topic.frequency * (topic.importance / topic.frequency);
  const baseLevel = Math.min(10, Math.max(1, Math.floor(relevance / 2)));

  // Бонус за разнообразие категорий
  const categoryBonus = topic.categories.size > 1 ? 1 : 0;

  // Бонус за связанные темы
  const relatedBonus = topic.relatedTopics.size > 3 ? 1 : 0;

  return Math.min(10, baseLevel + categoryBonus + relatedBonus);
}

/**
 * Генерация заметок для интереса
 */
function generateNotes(topic: TopicAnalysis): string {
  const memoryCount = topic.relatedMemories.length;
  const categories = Array.from(topic.categories).join(', ');

  return `Сгенерировано из ${memoryCount} воспоминаний (${categories}). 
Частота упоминаний: ${topic.frequency}, средняя важность: ${(topic.importance / topic.frequency).toFixed(1)}/10.
Связанные темы: ${Array.from(topic.relatedTopics).slice(0, 3).join(', ')}.`;
}

// Типы
interface TopicAnalysis {
  keyword: string;
  frequency: number;
  importance: number;
  categories: Set<string>;
  relatedMemories: any[];
  relatedTopics: Set<string>;
  relevance?: number; // Добавлено для сортировки
}

interface GeneratedInterest {
  topic: string;
  category: string;
  interestLevel: number;
  notes: string;
  relatedTopics: string[];
  sourceMemoryId?: string;
}
