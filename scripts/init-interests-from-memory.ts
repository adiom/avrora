/**
 * Инициализация интересов Avrora из её личной памяти
 * Запускается для создания интересов на основе накопленного опыта
 */

import { config } from 'dotenv';
import { generateInterestsFromMemory } from '../lib/ai/tools/generate-interests-from-memory';
import { closeConnection } from '../lib/avrora/reflection-queries';

config({ path: '.env.local' });

async function initInterestsFromMemory() {
  console.log('🧠 Инициализация интересов Avrora из памяти...\n');
  console.log('═'.repeat(60));

  try {
    const generateTool = generateInterestsFromMemory();

    // Генерируем интересы из всех категорий памяти
    const categories = [
      'insight',
      'pattern',
      'knowledge',
      'decision',
      'reflection',
    ];

    for (const category of categories) {
      console.log(`\n📁 Анализ категории: ${category}`);
      console.log('-'.repeat(40));

      try {
        const result = await generateTool.execute({
          category,
          minImportance: 5,
          maxInterests: 3,
        });
        console.log(result);
      } catch (error) {
        console.error(`❌ Ошибка для категории ${category}:`, error);
      }
    }

    // Общая генерация без фильтра по категории
    console.log('\n🎯 Общий анализ памяти...');
    console.log('-'.repeat(40));

    try {
      const result = await generateTool.execute({
        minImportance: 6,
        maxInterests: 10,
      });
      console.log(result);
    } catch (error) {
      console.error('❌ Ошибка общего анализа:', error);
    }

    console.log('\n═'.repeat(60));
    console.log('✨ Инициализация интересов завершена!\n');
  } catch (error) {
    console.error('❌ Критическая ошибка:', error);
    throw error;
  } finally {
    await closeConnection();
  }
}

initInterestsFromMemory()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
