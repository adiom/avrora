#!/usr/bin/env tsx

import { generateSuggestionsFromInterests } from '../lib/ai/tools/generate-suggestions-from-interests';
import { createSuggestionSet } from '../lib/aurora-suggestions';

async function updateSuggestionsFromInterests() {
  try {
    // Генерируем предложения на основе интересов
    const suggestions = await generateSuggestionsFromInterests();

    if (suggestions.length === 0) {
      return;
    }
    // suggestions.forEach((_suggestion, _index) => {});

    // Создаем новый набор предложений (старые деактивируются)
    const _newSuggestions = await createSuggestionSet(suggestions);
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
