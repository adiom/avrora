'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import {
  checkDatabaseConnectionWithUrl,
  generateAuthSecret,
  setConfigValueWithUrl,
  getConfigValue,
  updateDatabaseConnection,
} from '@/lib/db/config';
import { updateAuthSecret } from '@/lib/runtime-config';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

export interface SetupActionState {
  status: 'idle' | 'success' | 'error' | 'loading';
  message?: string;
  step?: string;
}

export interface ConfigData {
  postgresUrl: string;
  authSecret: string;
  openrouterApiKey: string;
}

/**
 * Проверить подключение к PostgreSQL
 */
export async function checkPostgresConnection(
  prevState: SetupActionState,
  formData: FormData,
): Promise<SetupActionState> {
  const postgresUrl = formData.get('postgresUrl') as string;

  if (!postgresUrl?.trim()) {
    return {
      status: 'error',
      message: 'Введите URL подключения к PostgreSQL',
    };
  }

  try {
    // Временно устанавливаем POSTGRES_URL для проверки
    const originalUrl = process.env.POSTGRES_URL;
    process.env.POSTGRES_URL = postgresUrl;

    const isConnected = await checkDatabaseConnection();

    // Восстанавливаем оригинальный URL
    process.env.POSTGRES_URL = originalUrl;

    if (isConnected) {
      return {
        status: 'success',
        message: 'Подключение к базе данных успешно!',
      };
    } else {
      return {
        status: 'error',
        message: 'Не удается подключиться к базе данных. Проверьте URL.',
      };
    }
  } catch (error) {
    console.error('PostgreSQL connection check failed:', error);
    return {
      status: 'error',
      message: 'Ошибка при проверке подключения к базе данных',
    };
  }
}

/**
 * Сгенерировать новый AUTH_SECRET
 */
export async function generateNewAuthSecret(): Promise<string> {
  return generateAuthSecret();
}

/**
 * Очистить все данные из БД с конкретным URL
 */
async function clearDatabaseWithUrl(url: string): Promise<void> {
  try {
    const testClient = postgres(url, { max: 1 });
    const testDb = drizzle(testClient);

    // Получаем все таблицы из схемы
    const tables = [
      'SystemConfig',
      'InboxMessage',
      'InboxContact',
      'Vote_v2',
      'Message_v2',
      'Document',
      'Suggestion',
      'AuroraSuggestion',
      'Stream',
      'RoomItem',
      'Room',
      'Chat',
      'TelegramLinkToken',
      'MagicToken',
      'User',
      'Message', // deprecated
      'Vote', // deprecated
    ];

    // Очищаем все таблицы в правильном порядке (сначала зависимые)
    for (const table of tables) {
      try {
        await testDb.execute(`TRUNCATE TABLE "${table}" CASCADE`);
      } catch (error) {
        // Игнорируем ошибки для несуществующих таблиц
        console.log(`Table ${table} not found or already empty`);
      }
    }

    await testClient.end();
  } catch (error) {
    console.error('Failed to clear database:', error);
    throw error;
  }
}

/**
 * Сохранить конфигурацию системы
 */
export async function saveConfiguration(
  prevState: SetupActionState,
  formData: FormData,
): Promise<SetupActionState> {
  try {
    const postgresUrl = formData.get('postgresUrl') as string;
    const redisUrl = formData.get('redisUrl') as string;
    const authSecret = formData.get('authSecret') as string;
    const openrouterApiKey = formData.get('openrouterApiKey') as string;

    // Валидация
    if (!postgresUrl?.trim()) {
      return {
        status: 'error',
        message: 'Введите URL подключения к PostgreSQL',
      };
    }

    if (!redisUrl?.trim()) {
      return {
        status: 'error',
        message: 'Введите URL подключения к Redis',
      };
    }

    if (!authSecret?.trim()) {
      return {
        status: 'error',
        message: 'AUTH_SECRET не может быть пустым',
      };
    }

    if (!openrouterApiKey?.trim()) {
      return {
        status: 'error',
        message: 'Введите API ключ OpenRouter',
      };
    }

    // Проверяем подключение к БД с переданным URL
    const isConnected = await checkDatabaseConnectionWithUrl(postgresUrl);
    if (!isConnected) {
      return {
        status: 'error',
        message:
          'Не удается подключиться к базе данных. Проверьте URL подключения.',
      };
    }

    // Устанавливаем POSTGRES_URL для работы с БД
    process.env.POSTGRES_URL = postgresUrl;

    // Очищаем БД перед сохранением новой конфигурации
    try {
      await clearDatabaseWithUrl(postgresUrl);
    } catch (error) {
      console.error('Failed to clear database:', error);
      return {
        status: 'error',
        message: 'Ошибка при очистке базы данных',
      };
    }

    // Сохраняем настройки в БД с конкретным URL
    const authSecretSaved = await setConfigValueWithUrl(
      postgresUrl,
      'AUTH_SECRET',
      authSecret,
      true, // encrypted
      'Секретный ключ для аутентификации',
    );

    const redisUrlSaved = await setConfigValueWithUrl(
      postgresUrl,
      'REDIS_URL',
      redisUrl,
      false,
      'URL подключения к Redis',
    );

    const openrouterApiKeySaved = await setConfigValueWithUrl(
      postgresUrl,
      'OPENROUTER_API_KEY',
      openrouterApiKey,
      false,
      'API ключ для OpenRouter',
    );

    if (!authSecretSaved || !redisUrlSaved || !openrouterApiKeySaved) {
      return {
        status: 'error',
        message: 'Ошибка при сохранении настроек в базе данных',
      };
    }

    // Обновляем глобальное подключение к БД
    updateDatabaseConnection(postgresUrl);

    // Обновляем AUTH_SECRET в runtime
    updateAuthSecret(authSecret);

    return {
      status: 'success',
      message: 'Конфигурация успешно сохранена!',
      step: 'saved',
    };
  } catch (error) {
    console.error('Failed to save configuration:', error);
    return {
      status: 'error',
      message: 'Ошибка при сохранении конфигурации',
    };
  }
}

/**
 * Запустить миграции базы данных
 */
export async function runMigrations(
  prevState: SetupActionState,
): Promise<SetupActionState> {
  try {
    const postgresUrl = process.env.POSTGRES_URL;
    if (!postgresUrl) {
      return {
        status: 'error',
        message: 'POSTGRES_URL не установлен',
      };
    }

    // Создаем новое подключение для миграций
    const migrationClient = postgres(postgresUrl, { max: 1 });
    const migrationDb = drizzle(migrationClient);

    await migrate(migrationDb, { migrationsFolder: './lib/db/migrations' });

    // Закрываем клиент миграций
    await migrationClient.end();

    return {
      status: 'success',
      message: 'Миграции успешно выполнены!',
      step: 'migrated',
    };
  } catch (error) {
    console.error('Migration failed:', error);
    return {
      status: 'error',
      message: `Ошибка при выполнении миграций: ${error instanceof Error ? error.message : 'Неизвестная ошибка'}`,
    };
  }
}

/**
 * Завершить настройку
 */
export async function completeSetup(): Promise<SetupActionState> {
  try {
    // Обновляем кэш
    revalidatePath('/');

    return {
      status: 'success',
      message: 'Настройка завершена!',
      step: 'complete',
    };
  } catch (error) {
    console.error('Failed to complete setup:', error);
    return {
      status: 'error',
      message: 'Ошибка при завершении настройки',
    };
  }
}

/**
 * Получить текущую конфигурацию
 */
export async function getCurrentConfig(): Promise<{
  postgresUrl: string | null;
  redisUrl: string | null;
  authSecret: string | null;
  openrouterApiKey: string | null;
}> {
  const postgresUrl = process.env.POSTGRES_URL || null;
  const redisUrl = process.env.REDIS_URL || null;
  const authSecret = await getConfigValue('AUTH_SECRET');
  const redisUrlFromDb = await getConfigValue('REDIS_URL');
  const openrouterApiKey = await getConfigValue('OPENROUTER_API_KEY');

  return {
    postgresUrl,
    redisUrl: redisUrl || redisUrlFromDb || null,
    authSecret,
    openrouterApiKey,
  };
}
