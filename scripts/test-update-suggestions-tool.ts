#!/usr/bin/env tsx

// Загружаем переменные окружения
import { config } from 'dotenv';
config({ path: '.env.local' });

import { updateSuggestionsTool } from '../lib/ai/tools/update-suggestions-tool';

async function testUpdateSuggestionsTool() {
  try {
    console.log('🧪 Тестирование tool обновления предложений...');

    const result = await updateSuggestionsTool.execute({
      reason: 'Тестирование нового tool для обновления предложений',
    });

    console.log('📊 Результат:');
    console.log(JSON.stringify(result, null, 2));

    if (result.success) {
      console.log('✅ Tool работает корректно!');
    } else {
      console.log('❌ Tool вернул ошибку');
    }
  } catch (error) {
    console.error('❌ Ошибка тестирования:', error);
  }
}

// Запуск только если файл выполняется напрямую
if (require.main === module) {
  testUpdateSuggestionsTool();
}

export { testUpdateSuggestionsTool };
