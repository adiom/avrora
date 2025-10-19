#!/usr/bin/env tsx

// Импорт основных методов генерации из пакета ai v5
import { generateObject } from 'ai';

import { generateSuggestionsFromInterests } from '../lib/ai/tools/generate-suggestions-from-interests';
import { createSuggestionSet } from '../lib/aurora-suggestions';

async function updateSuggestionsFromInterests() {
  try {
    console.log('🚀 Обновление предложений на основе интересов Авроры...');

    // Генерируем предложения на основе интересов
    const suggestions = await generateSuggestionsFromInterests();

    if (suggestions.length === 0) {
      console.log('❌ Не удалось сгенерировать предложения');
      return;
    }

    console.log(`📝 Сгенерировано ${suggestions.length} предложений:`);
    suggestions.forEach((suggestion, index) => {
      console.log(`  ${index + 1}. ${suggestion.title} - ${suggestion.label}`);
    });

    // Создаем новый набор предложений (старые деактивируются)
    const newSuggestions = await createSuggestionSet(suggestions);

    console.log(
      `✅ Обновлено ${newSuggestions.length} предложений в базе данных`,
    );
    console.log('🎉 Предложения успешно обновлены на основе интересов Авроры!');
  } catch (error) {
    console.error('❌ Ошибка обновления предложений:', error);
    process.exit(1);
  }
}

// Запуск только если файл выполняется напрямую
if (require.main === module) {
  updateSuggestionsFromInterests();
}

export { updateSuggestionsFromInterests };
