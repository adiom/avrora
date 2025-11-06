#!/usr/bin/env tsx

// Загружаем переменные окружения
import { config } from 'dotenv';
config({ path: '.env.local' });

async function testGenerateSuggestionsIntegration() {
  try {
  } catch (error) {
    console.error('❌ Ошибка интеграции:', error);
  }
}

// Запуск только если файл выполняется напрямую
if (require.main === module) {
  testGenerateSuggestionsIntegration();
}

export { testGenerateSuggestionsIntegration };
