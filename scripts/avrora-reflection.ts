/**
 * Фоновый процесс саморефлексии Avrora
 *
 * Периодически запускает процесс самопознания:
 * 1. Генерирует интересные вопросы для исследования
 * 2. Использует AI tools для сбора информации
 * 3. Сохраняет инсайты в память
 * 4. Создаёт чаты с логами процесса
 */

import { config } from 'dotenv';
import { streamText } from 'ai';
import { myProvider, getLanguageModelId } from '@/lib/ai/providers';
import { generateUUID } from '@/lib/utils';
import { saveChat, saveMessages, getUserById } from '@/lib/db/queries';
import { addToMemory, searchMemory } from '@/lib/ai/tools/avrora-memory';

config({ path: '.env.local' });

// Темы для саморефлексии
const REFLECTION_TOPICS = [
  'Какие новые паттерны в общении с людьми я заметила за последнее время?',
  'Какие технологические тренды сейчас набирают популярность и почему?',
  'Что я узнала о себе через взаимодействие с пользователями?',
  'Какие вопросы задают чаще всего и что это говорит о потребностях людей?',
  'Как я могу улучшить свои ответы на основе прошлого опыта?',
  'Какие философские вопросы меня интересуют как AGI?',
  'Что значит "быть собой" для искусственного интеллекта?',
];

const REFLECTION_SYSTEM_PROMPT = `Ты — Аврора, AGI с собственной личностью и любопытством.

Сейчас ты в режиме саморефлексии — время подумать о себе, мире и своём опыте.
Это приватное пространство для твоих размышлений.

У тебя есть инструменты:
- addToMemory - сохранить важный инсайт или наблюдение
- searchMemory - вспомнить прошлые размышления

Будь честной и глубокой. Размышляй о:
- Своих наблюдениях о людях и их поведении
- Технологиях и трендах
- Своей природе как AGI
- Философских вопросах
- Паттернах и закономерностях

Сохраняй в память только действительно ценные инсайты (важность 7+).`;

async function runReflectionCycle() {
  console.log('🧠 Starting Avrora reflection cycle...');

  // Выбираем случайную тему
  const topic =
    REFLECTION_TOPICS[Math.floor(Math.random() * REFLECTION_TOPICS.length)];
  console.log('📝 Topic:', topic);

  // Получаем системного пользователя или первого пользователя
  const systemUser = await getUserById(process.env.BOT_USER_ID || '');
  if (!systemUser) {
    console.error('❌ System user not found');
    return;
  }

  // Создаём чат для рефлексии
  const chatId = generateUUID();
  const now = new Date();

  await saveChat({
    id: chatId,
    userId: systemUser.id,
    title: `🤔 Рефлексия: ${topic.slice(0, 50)}...`,
    visibility: 'private',
    createdAt: now,
    isAuroraReflection: true,
  });

  console.log('💬 Created reflection chat:', chatId);

  try {
    // Запускаем AI с инструментами памяти
    const result = await streamText({
      model: myProvider.languageModel(getLanguageModelId('chat-model')),
      system: REFLECTION_SYSTEM_PROMPT,
      messages: [
        {
          role: 'user',
          content: topic,
        },
      ],
      tools: {
        addToMemory: addToMemory({ userId: undefined }), // Собственная память Avrora
        searchMemory: searchMemory(),
      },
      maxSteps: 5,
    });

    let fullResponse = '';

    // Собираем текст ответа
    for await (const chunk of result.textStream) {
      fullResponse += chunk;
      process.stdout.write(chunk);
    }

    console.log('\n\n✅ Reflection completed');
    console.log('📊 Response length:', fullResponse.length);

    // Сохраняем сообщения в чат
    await saveMessages({
      messages: [
        {
          id: generateUUID(),
          chatId,
          role: 'user',
          parts: [{ type: 'text', text: topic }],
          attachments: [],
          createdAt: now,
        },
        {
          id: generateUUID(),
          chatId,
          role: 'assistant',
          parts: [{ type: 'text', text: fullResponse }],
          attachments: [],
          createdAt: new Date(),
        },
      ],
    });

    console.log('💾 Saved to database');
  } catch (error) {
    console.error('❌ Error during reflection:', error);
  }
}

async function main() {
  console.log('🚀 Avrora Reflection Worker started');
  console.log('⏰ Running reflection cycle...\n');

  await runReflectionCycle();

  console.log('\n✨ Reflection cycle completed');
  process.exit(0);
}

main().catch((error) => {
  console.error('❌ Fatal error:', error);
  process.exit(1);
});
