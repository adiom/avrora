import 'server-only';

import { getConfigValue } from './db/config';

let configLoaded = false;

/**
 * Загрузить конфигурацию из БД в process.env
 */
export async function loadConfigFromDatabase(): Promise<void> {
  if (configLoaded) {
    return;
  }

  try {
    // Загружаем AUTH_SECRET из БД, если не задан в env
    if (!process.env.AUTH_SECRET) {
      const authSecret = await getConfigValue('AUTH_SECRET');
      if (authSecret) {
        process.env.AUTH_SECRET = authSecret;
      }
    }

    // Загружаем OPENROUTER_API_KEY из БД, если не задан в env
    if (!process.env.OPENROUTER_API_KEY) {
      const openrouterApiKey = await getConfigValue('OPENROUTER_API_KEY');
      if (openrouterApiKey) {
        process.env.OPENROUTER_API_KEY = openrouterApiKey;
      }
    }

    configLoaded = true;
  } catch (error) {
    console.error('Failed to load config from database:', error);
    // Не выбрасываем ошибку, чтобы не ломать приложение
  }
}

/**
 * Проверить, загружена ли конфигурация
 */
export function isConfigLoaded(): boolean {
  return configLoaded;
}
