#!/usr/bin/env tsx

// Загружаем переменные окружения
import { config } from 'dotenv';
config({ path: '.env.local' });

import { updateSuggestionsTool } from '../lib/ai/tools/update-suggestions-tool';
import { generateSuggestionsFromInterests } from '../lib/ai/tools/generate-suggestions-from-interests';

async function testUpdateSuggestionsTool() {
  try {
    const suggestions = await generateSuggestionsFromInterests();
    // suggestions.forEach((_s, _i) => {});
    const result = await updateSuggestionsTool.execute({
      reason: 'Тестирование нового tool для обновления предложений',
    });

    // if (result.success) {}
    // else {}
  } catch (error) {
    console.error('❌ Ошибка тестирования:', error);
  }
}

// Запуск только если файл выполняется напрямую
if (require.main === module) {
  testUpdateSuggestionsTool();
}

export { testUpdateSuggestionsTool };
