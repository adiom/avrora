import 'server-only';

// Конфигурация теперь загружается из .env.local
// Этот файл оставлен для будущего UI управления настройками

let configLoaded = false;

/**
 * Загрузить конфигурацию из БД в process.env
 * @deprecated Используется .env.local для конфигурации
 */
export async function loadConfigFromDatabase(): Promise<void> {
  // Конфигурация загружается из .env.local
  configLoaded = true;
}

/**
 * Проверить, загружена ли конфигурация
 */
export function isConfigLoaded(): boolean {
  return configLoaded;
}
