/**
 * Инициализация интересов Avrora из её личной памяти
 * Запускается для создания интересов на основе накопленного опыта
 */

import { config } from 'dotenv';
import { generateInterestsFromMemory } from '../lib/ai/tools/generate-interests-from-memory';
import { closeConnection } from '../lib/avrora/reflection-queries';

config({ path: '.env.local' });

async function initInterestsFromMemory() {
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
      try {
        const _result = await generateTool.execute({
          category,
          minImportance: 5,
          maxInterests: 3,
        });
      } catch (error) {
        console.error(`❌ Ошибка для категории ${category}:`, error);
      }
    }

    try {
      const _result = await generateTool.execute({
        minImportance: 6,
        maxInterests: 10,
      });
    } catch (error) {
      console.error('❌ Ошибка общего анализа:', error);
    }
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
