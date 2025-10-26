#!/usr/bin/env tsx

// Загружаем переменные окружения
import { config } from 'dotenv';
config({ path: '.env.local' });

import { updateSuggestionsTool } from '../lib/ai/tools/update-suggestions-tool';
import { generateSuggestionsFromInterests } from '../lib/ai/tools/generate-suggestions-from-interests';

async function testUpdateSuggestionsTool() {
  try {
    console.log('🧪 Тестирование инструментов обновления предложений...');

    // Сначала тестируем генерацию предложений
    console.log('\n📝 Тестирую generateSuggestionsFromInterests...');
    const suggestions = await generateSuggestionsFromInterests();
    console.log(`✅ Сгенерировано ${suggestions.length} предложений:`);
    suggestions.forEach((s, i) => {
      console.log(`  ${i + 1}. ${s.title} - ${s.label}`);
    });

    // Затем тестируем инструмент
    console.log('\n🔧 Тестирую updateSuggestionsTool...');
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
