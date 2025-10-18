import 'server-only';

import { loadConfigFromDatabase } from './config-loader';

let initialized = false;

/**
 * Инициализировать конфигурацию при старте приложения
 */
export async function initConfig(): Promise<void> {
  if (initialized) {
    return;
  }

  try {
    await loadConfigFromDatabase();
    initialized = true;
  } catch (error) {
    console.error('Failed to initialize config:', error);
    // Не выбрасываем ошибку, чтобы не ломать приложение
  }
}

/**
 * Проверить, инициализирована ли конфигурация
 */
export function isConfigInitialized(): boolean {
  return initialized;
}
