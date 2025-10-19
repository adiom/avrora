import 'server-only';

// Конфигурация теперь загружается из .env.local
// Этот файл оставлен для будущего UI управления настройками

const runtimeConfig: Record<string, string> = {};

/**
 * Загрузить конфигурацию из БД в runtime
 * @deprecated Используется .env.local для конфигурации
 */
export async function loadRuntimeConfig(): Promise<void> {
  // Конфигурация загружается из .env.local
}

/**
 * Обновить AUTH_SECRET в runtime
 * @deprecated Используется .env.local для конфигурации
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
