import 'server-only';

import { getConfigValue } from './db/config';

const runtimeConfig: Record<string, string> = {};

/**
 * Загрузить конфигурацию из БД в runtime
 */
export async function loadRuntimeConfig(): Promise<void> {
  try {
    // Загружаем AUTH_SECRET из БД, если не задан в env
    if (
      !process.env.AUTH_SECRET ||
      process.env.AUTH_SECRET.startsWith('temp-secret-for-setup-')
    ) {
      const authSecret = await getConfigValue('AUTH_SECRET');
      if (authSecret) {
        process.env.AUTH_SECRET = authSecret;
        runtimeConfig.AUTH_SECRET = authSecret;
      }
    }

    // Загружаем OPENROUTER_API_KEY из БД, если не задан в env
    if (!process.env.OPENROUTER_API_KEY) {
      const openrouterApiKey = await getConfigValue('OPENROUTER_API_KEY');
      if (openrouterApiKey) {
        process.env.OPENROUTER_API_KEY = openrouterApiKey;
        runtimeConfig.OPENROUTER_API_KEY = openrouterApiKey;
      }
    }
  } catch (error) {
    console.error('Failed to load runtime config:', error);
    // Не выбрасываем ошибку, чтобы не ломать приложение
  }
}

/**
 * Обновить AUTH_SECRET в runtime
 */
export function updateAuthSecret(secret: string): void {
  process.env.AUTH_SECRET = secret;
  runtimeConfig.AUTH_SECRET = secret;
}

/**
 * Получить текущую конфигурацию
 */
export function getRuntimeConfig(): Record<string, string> {
  return { ...runtimeConfig };
}
