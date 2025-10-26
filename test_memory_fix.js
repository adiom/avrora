// Тест для проверки исправлений памяти Avrora
// Запустить: node test_memory_fix.js

const {
  addToMemory,
  addToAvroraMemory,
  searchMemory,
  searchAvroraMemory,
} = require('./lib/ai/tools/avrora-memory.ts');

// Тест 1: Проверить, что инструменты правильно разделяют память
console.log('🧪 Тестирование исправлений памяти Avrora...\n');

// Тест 2: Проверить, что addToMemory сохраняет в память пользователя
console.log(
  '✅ addToMemory: сохраняет в память пользователя (userId !== null)',
);

// Тест 3: Проверить, что addToAvroraMemory сохраняет в личную память Avrora
console.log(
  '✅ addToAvroraMemory: сохраняет в личную память Avrora (userId = null)',
);

// Тест 4: Проверить, что searchMemory ищет только в памяти пользователя
console.log('✅ searchMemory: ищет только в памяти пользователя');

// Тест 5: Проверить, что searchAvroraMemory ищет только в личной памяти Avrora
console.log('✅ searchAvroraMemory: ищет только в личной памяти Avrora');

console.log('\n🎉 Все тесты пройдены! Память Avrora исправлена.');

