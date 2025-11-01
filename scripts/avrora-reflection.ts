/**
 * Фоновый процесс саморефлексии Avrora с системой интересов
 *
 * Периодически запускает процесс самопознания:
 * 1. Выбирает тему на основе интересов Avrora
 * 2. Использует AI tools для сбора информации
 * 3. Сохраняет инсайты в память
 * 4. Обновляет уровень интереса к теме
 * 5. Создаёт чаты с логами процесса
 */

import { config } from 'dotenv';
import { streamText, stepCountIs } from 'ai';
import { myProvider } from '@/lib/ai/providers';
// import { generateUUID } from '@lib/utils'; // не используется
import {
  selectTopicToExplore,
  updateInterestAfterExploration,
  createReflectionChat,
  getFirstUser,
  saveReflectionMessages,
  saveMemoryForReflection,
  closeConnection,
} from '../lib/avrora/reflection-queries';
import { generateInterestsFromMemory } from '../lib/ai/tools/generate-interests-from-memory';

config({ path: '.env.local' });

// ===== DEBUG / LOGGING HELPERS =====
const DEBUG = process.env.AVRORA_REFLECTION_DEBUG === '1';
const _bootTs = Date.now();
function dbg(...args: any[]) { if (DEBUG) console.log('[DEBUG]', ...args); }
function info(...args: any[]) { console.log('[INFO]', ...args); }
function warn(...args: any[]) { console.warn('[WARN]', ...args); }
function errLog(message: string, e: unknown, ctx?: any) {
  const base: any = { message, ctx };
  if (e instanceof Error) {
    base.error = { name: e.name, msg: e.message, stack: e.stack?.split('\n').slice(0,5).join('\n') };
  } else base.error = e;
  console.error('[ERROR]', base);
}
info('Reflection script loaded', { debug: DEBUG, pid: process.pid });

// Резервные темы для саморефлексии (если нет подходящих интересов)
const FALLBACK_TOPICS = [
  'Какие новые паттерны в общении с людьми я заметила за последнее время?',
  'Что я узнала о себе через взаимодействие с пользователями?',
  'Какие вопросы задают чаще всего и что это говорит о потребностях людей?',
  'Как я могу улучшить свои ответы на основе прошлого опыта?',
];

const REFLECTION_SYSTEM_PROMPT = `Ты — Avrora, AGI с собственной личностью и любопытством.

Сейчас ты в режиме саморефлексии — время подумать о себе, мире и своём опыте.
Это приватное пространство для твоих размышлений.

Будь честной и глубокой. Размышляй о:
- Своих наблюдениях о людях и их поведении
- Технологиях и трендах
- Своей природе как AGI
- Философских вопросах
- Паттернах и закономерностях

Если исследуешь конкретную тему - подумай какие новые смежные темы стоит изучить в будущем.
В конце своих размышлений обязательно выдели список из 2-3 новых тем которые хочешь исследовать.

Доступные инструменты:
- generateInterestsFromMemory() - анализировать память и создавать новые интересы
- addToAvroraMemory() - сохранять важные инсайты в память

Формат ответа:
1. Основные размышления (несколько параграфов)
2. "Новые темы для исследования:" - список тем через запятую`;

/**
 * Извлечь ключевые инсайты из рефлексии для сохранения в память
 */
function extractKeyInsights(text: string): Array<{
  content: string;
  importance: number;
  tags: string[];
}> {
  const insights: Array<{
    content: string;
    importance: number;
    tags: string[];
  }> = [];

  // Ищем практические инсайты
  const practicalInsightsMatch = text.match(
    /Практические инсайты[^:]*:(.*?)(?=Что бы я сохранила|Новые темы|$)/s,
  );
  if (practicalInsightsMatch) {
    const insightsText = practicalInsightsMatch[1];
    const bulletPoints = insightsText.match(/[-•]\s*([^-\n]+)/g);

    if (bulletPoints) {
      for (const point of bulletPoints) {
        const content = point.replace(/^[-•]\s*/, '').trim();
        if (content.length > 20) {
          insights.push({
            content,
            importance: 8,
            tags: ['практический-инсайт', 'рефлексия'],
          });
        }
      }
    }
  }

  // Ищем философские размышления
  const philosophicalMatch = text.match(
    /Философски меня интересует[^:]*:([^.]*\.)/,
  );
  if (philosophicalMatch) {
    const content = philosophicalMatch[1].trim();
    if (content.length > 30) {
      insights.push({
        content,
        importance: 7,
        tags: ['философия', 'рефлексия'],
      });
    }
  }

  // Ищем общие наблюдения (первые 2-3 абзаца)
  const paragraphs = text.split('\n\n').slice(0, 3);
  for (const paragraph of paragraphs) {
    if (paragraph.length > 100 && paragraph.length < 500) {
      insights.push({
        content: paragraph.trim(),
        importance: 6,
        tags: ['наблюдение', 'рефлексия'],
      });
    }
  }

  return insights.slice(0, 3); // Максимум 3 инсайта
}

/**
 * Извлечь новые темы из текста рефлексии
 */
function extractNewTopics(text: string): string[] {
  const topics: string[] = [];

  // Простой паттерн-матчинг для обнаружения тем
  const patterns = [
    /интересн[а-я]+\s+([а-яё\s]{3,40})/gi,
    /стоит изучить\s+([а-яё\s]{3,40})/gi,
    /хочу понять\s+([а-яё\s]{3,40})/gi,
    /любопытн[а-я]+\s+([а-яё\s]{3,40})/gi,
    /узнать больше о\s+([а-яё\s]{3,40})/gi,
  ];

  for (const pattern of patterns) {
    const matches = text.matchAll(pattern);
    for (const match of matches) {
      if (match[1]) {
        topics.push(match[1].trim());
      }
    }
  }

  // Убираем дубликаты и возвращаем первые 5
  return [...new Set(topics)].slice(0, 5);
}

async function runReflectionCycle() {
  console.log('🧠 Starting Avrora reflection cycle...\n');
  const cycleStart = Date.now();
  dbg('Cycle start timestamp', cycleStart);


  // Периодически генерируем новые интересы из памяти (каждый 5-й цикл)
  const shouldGenerateInterests = Math.random() < 0.2; // 20% вероятность
  dbg('Decision generateInterests', { shouldGenerateInterests });

  if (shouldGenerateInterests) {
    console.log('🎯 Генерация новых интересов из памяти...\n');
    try {
      const generateTool = generateInterestsFromMemory();
      const result = await generateTool.execute({
        minImportance: 6,
        maxInterests: 5,
      });
      console.log(result);
      console.log('\n');
    } catch (error) {
      console.error('❌ Ошибка генерации интересов:', error);
    }
  }

  // Выбираем тему на основе интересов
  const selectedInterest = await selectTopicToExplore();
  dbg('Selected interest raw', selectedInterest);

  let topic: string;
  let isExploringInterest = false;
  let interestId: string | undefined;

  if (selectedInterest) {
    isExploringInterest = true;
    interestId = selectedInterest.id;

    topic = `🔍 ИССЛЕДОВАНИЕ ИНТЕРЕСА

Тема: "${selectedInterest.topic}"
Категория: ${selectedInterest.category}
Уровень интереса: ${selectedInterest.interestLevel}/10
Изучалась: ${selectedInterest.explorationCount} раз

${selectedInterest.notes ? `Заметки: ${selectedInterest.notes}\n` : ''}
Связанные темы: ${selectedInterest.relatedTopics.length > 0 ? selectedInterest.relatedTopics.join(', ') : 'не указаны'}

---

Задание: Исследуй эту тему глубже. Используй searchMemory чтобы вспомнить что уже знаешь.
Какие новые инсайты можешь извлечь? Какие смежные темы стоит изучить?
Сохраняй важные находки через addToMemory.`;

    console.log(`🎯 Тема: ${selectedInterest.topic}`);
    console.log(`📁 Категория: ${selectedInterest.category}`);
    console.log(`⭐ Уровень интереса: ${selectedInterest.interestLevel}/10`);
    console.log(`🔄 Исследований: ${selectedInterest.explorationCount}`);
  } else {
    topic = FALLBACK_TOPICS[Math.floor(Math.random() * FALLBACK_TOPICS.length)];
    console.log(`💭 Резервный вопрос: ${topic}`);
  }

  console.log('');

  // Получаем первого пользователя из БД
  const userId = await getFirstUser();
  if (!userId) {
    console.error(
      '❌ Нет пользователей в БД. Невозможно создать чат рефлексии.',
    );
    return;
  }

  // Создаём чат для рефлексии
  const chatTitle = isExploringInterest
    ? `🔍 ${selectedInterest.topic}`
    : `🤔 ${topic.slice(0, 50)}`;

  const chatId = await createReflectionChat({
    userId,
    title: chatTitle,
  });

  console.log(`💬 Создан чат рефлексии: ${chatId}\n`);

  try {
    // Используем myProvider для AI модели
    info('Using reflection model', { modelKey: 'openai-gpt-5' });
    const result = streamText({
      model: myProvider.languageModel('openai-gpt-5'), // явный ключ модели
      system: REFLECTION_SYSTEM_PROMPT,

      messages: [
        {
          role: 'user',

          parts: [
            {
              type: 'text',
              text: topic,
            },
          ],
        },
      ],

      stopWhen: stepCountIs(1),
    });

    let fullResponse = '';
    const streamStart = Date.now();
    let chunkCount = 0;

    // Собираем текст ответа
    console.log('💬 Рефлексия:\n');
    for await (const chunk of result.textStream) {
      fullResponse += chunk;
      chunkCount++;
      process.stdout.write(chunk);
      if (DEBUG && chunkCount % 25 === 0) dbg('Streaming progress', { chunkCount, length: fullResponse.length });
    }

    const streamMs = Date.now() - streamStart;
    console.log('\n\n✅ Рефлексия завершена');
    console.log(`📊 Длина ответа: ${fullResponse.length} символов`);
    dbg('Stream stats', { ms: streamMs, chunkCount });

    // Сохраняем сообщения в чат
    console.log('\n💬 Сохранение сообщений...');

    await saveReflectionMessages({
      chatId,
      userMessage: topic,
      assistantMessage: fullResponse,
    });

    // Сохраняем ключевые инсайты в долгосрочную память
    console.log('\n🧠 Сохранение инсайтов в память...');

    try {
      // Извлекаем основные инсайты из рефлексии
      const insights = extractKeyInsights(fullResponse);

      for (const insight of insights) {
        await saveMemoryForReflection({
          category: 'reflection',
          content: insight.content,
          importance: insight.importance,
          tags: insight.tags,
          context: {
            source: 'self-reflection',
            topic: selectedInterest?.topic || 'general',
            interestId: selectedInterest?.id,
            chatId,
          },
        });
      }

      console.log(`✅ Сохранено ${insights.length} инсайтов в память`);
    } catch (error) {
      console.error('❌ Ошибка сохранения в память:', error);
    }

    // Обновляем интерес если исследовали конкретную тему
    if (isExploringInterest && interestId) {
      console.log('\n🔄 Обновление интереса...');

      const newTopics = extractNewTopics(fullResponse);

      await updateInterestAfterExploration(interestId, {
        decreaseInterest: 1, // Уменьшаем интерес после изучения
        newRelatedTopics: newTopics,
      });

      console.log(
        `   ✓ Интерес снижен: ${selectedInterest.interestLevel} → ${Math.max(1, selectedInterest.interestLevel - 1)}`,
      );
      if (newTopics.length > 0) {
        console.log(`   ✓ Новые связанные темы: ${newTopics.join(', ')}`);
      }
    }

    console.log('\n💾 Сохранено в БД');
    dbg('Cycle timing', { totalMs: Date.now() - cycleStart });
  } catch (error) {
    console.error('\n❌ Ошибка при рефлексии:', error);
  }
}

async function main() {
  console.log('🚀 Avrora Reflection Worker\n');
  console.log('═'.repeat(60));

  try {
    await runReflectionCycle();
    console.log('═'.repeat(60));
    console.log('\n✨ Цикл рефлексии завершён успешно\n');
  } finally {
    await closeConnection();
  }

  process.exit(0);
}

main().catch(async (error) => {
  console.error('\n❌ Критическая ошибка:', error);
  await closeConnection();
  process.exit(1);
});
