#!/usr/bin/env tsx

/**
 * Скрипт для автоматического тестирования setup страницы
 * Запускает браузер, заполняет форму и проверяет результат
 */

import { chromium } from 'playwright';

const BASE_URL = 'http://192.168.199.15:3000';

async function testSetup() {
  const browser = await chromium.launch({
    headless: false, // Показываем браузер для отладки
    slowMo: 1000, // Замедляем для наблюдения
  });

  try {
    const page = await browser.newPage();
    await page.goto(`${BASE_URL}/setup`);

    // Ждем загрузки формы
    await page.waitForSelector('form', { timeout: 10000 });

    // Проверяем предзаполненные значения
    const _postgresValue = await page.inputValue('input[name="postgresUrl"]');
    const _redisValue = await page.inputValue('input[name="redisUrl"]');
    const _apiKeyValue = await page.inputValue(
      'input[name="openrouterApiKey"]',
    );
    await page.click('button:has-text("Сгенерировать")');
    await page.waitForTimeout(2000); // Ждем генерации

    const _authSecretValue = await page.inputValue('input[name="authSecret"]');
    await page.click('button:has-text("Сохранить конфигурацию")');

    // Ждем перехода к миграциям
    await page.waitForSelector('button:has-text("Запустить миграции")', {
      timeout: 10000,
    });
    await page.click('button:has-text("Запустить миграции")');

    // Ждем завершения миграций
    await page.waitForSelector('button:has-text("Завершить настройку")', {
      timeout: 30000,
    });
    await page.click('button:has-text("Завершить настройку")');

    // Ждем редиректа на главную страницу
    await page.waitForURL(`${BASE_URL}/`, { timeout: 10000 });
  } catch (error) {
    console.error('❌ Ошибка при тестировании setup:', error);
    throw error;
  } finally {
    await browser.close();
  }
}

// Запускаем тест
testSetup().catch(console.error);
