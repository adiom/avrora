import 'server-only';

import {
  checkDatabaseConnection,
  checkSystemConfigTable,
  isSystemConfigured,
} from './db/config';

export interface SystemCheckResult {
  configured: boolean;
  checks: {
    postgresUrl: boolean;
    postgresConnection: boolean;
    systemConfigTable: boolean;
    authSecret: boolean;
    openrouterApiKey: boolean;
  };
  errors: string[];
}

/**
 * Проверить готовность системы к работе
 */
export async function checkSystemConfiguration(): Promise<SystemCheckResult> {
  const result: SystemCheckResult = {
    configured: false,
    checks: {
      postgresUrl: false,
      postgresConnection: false,
      systemConfigTable: false,
      authSecret: false,
      openrouterApiKey: false,
    },
    errors: [],
  };

  // 1. Проверяем наличие POSTGRES_URL
  if (!process.env.POSTGRES_URL) {
    result.errors.push('POSTGRES_URL не задан в переменных окружения');
    return result;
  }
  result.checks.postgresUrl = true;

  // 2. Проверяем подключение к БД
  const dbConnected = await checkDatabaseConnection();
  if (!dbConnected) {
    result.errors.push('Не удается подключиться к базе данных');
    return result;
  }
  result.checks.postgresConnection = true;

  // 3. Проверяем наличие таблицы SystemConfig
  const tableExists = await checkSystemConfigTable();
  if (!tableExists) {
    result.errors.push(
      'Таблица SystemConfig не существует. Необходимо выполнить миграции',
    );
    return result;
  }
  result.checks.systemConfigTable = true;

  // 4. Проверяем конфигурацию системы
  const systemConfigured = await isSystemConfigured();
  if (!systemConfigured) {
    result.errors.push(
      'Система не настроена. Необходимо заполнить обязательные настройки',
    );
    return result;
  }

  // 5. Проверяем отдельные ключи
  const { getConfigValue } = await import('./db/config');

  const authSecret = await getConfigValue('AUTH_SECRET');
  result.checks.authSecret = !!(authSecret && authSecret.trim() !== '');

  const openrouterApiKey = await getConfigValue('OPENROUTER_API_KEY');
  result.checks.openrouterApiKey = !!(
    openrouterApiKey && openrouterApiKey.trim() !== ''
  );

  // Система настроена, если все проверки пройдены
  result.configured =
    result.checks.postgresUrl &&
    result.checks.postgresConnection &&
    result.checks.systemConfigTable &&
    result.checks.authSecret &&
    result.checks.openrouterApiKey;

  return result;
}

/**
 * Проверить, нужно ли показывать страницу настройки
 */
export async function shouldShowSetupPage(): Promise<boolean> {
  const check = await checkSystemConfiguration();
  return !check.configured;
}
