#!/usr/bin/env tsx

import { createSuggestionSet } from '../lib/aurora-suggestions';

// Начальные предложения для Авроры
const initialSuggestions = [
  {
    title: 'Нарисуй словами',
    label: 'чувства города',
    action: 'Если бы у города были чувства, какими они были бы?',
    order: 0,
  },
  {
    title: 'Представь диалог',
    label: 'чайник и тостер',
    action: 'Представь диалог между чайником и тостером на кухне ночью.',
    order: 1,
  },
  {
    title: 'Объясни через метафору',
    label: 'интернет как океан',
    action: 'Объясни интернет как океан: кто там рыбы, а кто акулы?',
    order: 2,
  },
  {
    title: 'Сочини легенду',
    label: 'первый компьютер',
    action: 'Сочини легенду о первом компьютере, который научился мечтать.',
    order: 3,
  },
  {
    title: 'Раскрой тайну',
    label: 'загадка кошек',
    action: 'Почему кошки ведут себя так, будто они знают больше, чем мы?',
    order: 4,
  },
  {
    title: 'Создай инструкцию',
    label: 'как дружить с роботом',
    action: 'Напиши пошаговую инструкцию: как подружиться с роботом-пылесосом?',
    order: 5,
  },
];

async function initSuggestions() {
  try {
    console.log('🚀 Инициализация предложений Авроры...');

    const suggestions = await createSuggestionSet(initialSuggestions);

    console.log(`✅ Создано ${suggestions.length} предложений:`);
    suggestions.forEach((suggestion, index) => {
      console.log(`  ${index + 1}. ${suggestion.title} - ${suggestion.label}`);
    });

    console.log('🎉 Инициализация завершена!');
  } catch (error) {
    console.error('❌ Ошибка инициализации:', error);
    process.exit(1);
  }
}

// Запуск только если файл выполняется напрямую
if (require.main === module) {
  initSuggestions();
}

export { initSuggestions };
