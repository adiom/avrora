#!/usr/bin/env tsx

/**
 * Скрипт для автоматического тестирования setup страницы
 * Запускает браузер, заполняет форму и проверяет результат
 */

import { chromium } from 'playwright';

const BASE_URL = 'http://192.168.199.15:3000';

async function testSetup() {
  console.log('🚀 Запуск автоматического тестирования setup...');

  const browser = await chromium.launch({
    headless: false, // Показываем браузер для отладки
    slowMo: 1000, // Замедляем для наблюдения
  });

  try {
    const page = await browser.newPage();

    // Переходим на страницу setup
    console.log('📄 Переход на /setup...');
    await page.goto(`${BASE_URL}/setup`);

    // Ждем загрузки формы
    await page.waitForSelector('form', { timeout: 10000 });
    console.log('✅ Форма загружена');

    // Проверяем предзаполненные значения
    const postgresValue = await page.inputValue('input[name="postgresUrl"]');
    const redisValue = await page.inputValue('input[name="redisUrl"]');
    const apiKeyValue = await page.inputValue('input[name="openrouterApiKey"]');

    console.log('📝 Предзаполненные значения:');
    console.log(`  PostgreSQL: ${postgresValue}`);
    console.log(`  Redis: ${redisValue}`);
    console.log(`  API Key: ${apiKeyValue.substring(0, 20)}...`);

    // Генерируем AUTH_SECRET
    console.log('🔑 Генерация AUTH_SECRET...');
    await page.click('button:has-text("Сгенерировать")');
    await page.waitForTimeout(2000); // Ждем генерации

    const authSecretValue = await page.inputValue('input[name="authSecret"]');
    console.log(`  AUTH_SECRET: ${authSecretValue.substring(0, 20)}...`);

    // Сохраняем конфигурацию
    console.log('💾 Сохранение конфигурации...');
    await page.click('button:has-text("Сохранить конфигурацию")');

    // Ждем перехода к миграциям
    await page.waitForSelector('button:has-text("Запустить миграции")', {
      timeout: 10000,
    });
    console.log('✅ Конфигурация сохранена, переход к миграциям');

    // Запускаем миграции
    console.log('🗄️ Запуск миграций...');
    await page.click('button:has-text("Запустить миграции")');

    // Ждем завершения миграций
    await page.waitForSelector('button:has-text("Завершить настройку")', {
      timeout: 30000,
    });
    console.log('✅ Миграции завершены');

    // Завершаем настройку
    console.log('🎉 Завершение настройки...');
    await page.click('button:has-text("Завершить настройку")');

    // Ждем редиректа на главную страницу
    await page.waitForURL(`${BASE_URL}/`, { timeout: 10000 });
    console.log('✅ Настройка завершена, переход на главную страницу');

    console.log('🎉 Автоматическое тестирование setup завершено успешно!');
  } catch (error) {
    console.error('❌ Ошибка при тестировании setup:', error);
    throw error;
  } finally {
    await browser.close();
  }
}

// Запускаем тест
testSetup().catch(console.error);
