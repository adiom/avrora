'use server';
import { revalidatePath } from 'next/cache';
import {
  checkDatabaseConnectionWithUrl,
  generateAuthSecret,
  getConfigValue,
  updateDatabaseConnection,
} from '@/lib/db/config';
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
    const isConnected = await checkDatabaseConnectionWithUrl(postgresUrl);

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
      'AvroraSuggestion',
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

    // Дополнительно очищаем SystemConfig отдельно
    try {
      await testDb.execute(`DELETE FROM "SystemConfig"`);
    } catch (error) {
      console.log('SystemConfig table not found or already empty');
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

    // Сначала выполняем миграции, чтобы создать таблицы
    try {
      const migrationClient = postgres(postgresUrl, { max: 1 });
      const migrationDb = drizzle(migrationClient);
      await migrate(migrationDb, { migrationsFolder: './lib/db/migrations' });
      await migrationClient.end();
    } catch (error) {
      console.error('Migration failed:', error);
      return {
        status: 'error',
        message: 'Ошибка при выполнении миграций',
      };
    }

    // Очищаем только данные из SystemConfig (конфигурацию)
    try {
      const clearClient = postgres(postgresUrl, { max: 1 });
      const clearDb = drizzle(clearClient);
      await clearDb.execute(`DELETE FROM "SystemConfig"`);
      await clearClient.end();
    } catch (error) {
      console.log('SystemConfig table not found or already empty');
    }

    // Конфигурация теперь хранится в .env.local
    // Здесь только выполняем миграции БД

    // Обновляем глобальное подключение к БД
    updateDatabaseConnection(postgresUrl);

    return {
      status: 'success',
      message: 'Миграции БД успешно выполнены!',
      step: 'saved',
    };
  } catch (error) {
    console.error('Failed to save configuration:', error);
    return {
      status: 'error',
      message: 'Ошибка при выполнении миграций БД',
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
 * Сбросить (очистить) БД и заново применить миграции
 */
export async function resetDatabase(
  prevState: SetupActionState,
  formData: FormData,
): Promise<SetupActionState> {
  try {
    const postgresUrl = (formData.get('postgresUrl') as string) || process.env.NEXT_PUBLIC_POSTGRES_URL || process.env.POSTGRES_URL;
    if (!postgresUrl) {
      return { status: 'error', message: 'POSTGRES_URL не задан' };
    }

    // Подключение отдельным клиентом
    const client = postgres(postgresUrl, { max: 1 });
    const dbConn = drizzle(client);

    // Список таблиц public
    const tablesRes = await dbConn.execute(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public'`
    );
    const tableNames = (tablesRes as any[]).map(r => r.tablename as string);

    // Дропаем все таблицы (чистый старт)
    for (const t of tableNames) {
      try {
        await dbConn.execute(`DROP TABLE IF EXISTS "${t}" CASCADE;`);
      } catch (e) {
        console.log('drop table skip', t);
      }
    }

    // Дропаем таблицу миграций Drizzle
    try {
      await dbConn.execute(`DROP TABLE IF EXISTS "__drizzle_migrations" CASCADE;`);
      console.log('Таблица миграций Drizzle удалена');
    } catch (e) {
      console.log('drop drizzle migrations skip');
    }

    // (Опционально) дроп последовательности
    const seqRes = await dbConn.execute(
      `SELECT c.relname as seq FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relkind = 'S' AND n.nspname = 'public'`
    );
    for (const r of seqRes as any[]) {
      try { await dbConn.execute(`DROP SEQUENCE IF EXISTS "${r.seq}" CASCADE;`); } catch {}
    }

    await client.end();

    // Применяем миграции заново
    try {
      console.log('Начинаем миграции...');
      const migrationClient = postgres(postgresUrl, { max: 1 });
      const migrationDb = drizzle(migrationClient);
      console.log('Папка миграций:', './lib/db/migrations');
      await migrate(migrationDb, { migrationsFolder: './lib/db/migrations' });
      console.log('Миграции выполнены успешно');
      await migrationClient.end();
    } catch (e) {
      console.error('Ошибка миграций:', e);
      return { status: 'error', message: `Миграции после сброса не прошли: ${e instanceof Error ? e.message : 'Неизвестная ошибка'}` };
    }

    // Обновляем глобальное соединение
    process.env.POSTGRES_URL = postgresUrl;
    updateDatabaseConnection(postgresUrl);

    return { status: 'success', message: 'БД сброшена и миграции применены', step: 'reset' };
  } catch (e) {
    console.error('reset db failed', e);
    return { status: 'error', message: 'Ошибка при сбросе БД' };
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
  embeddingApiUrl: string | null;
  embeddingModel: string | null;
  embeddingDimensions: string | null;
  telegramBotToken: string | null;
  botToken: string | null;
}> {
  const postgresUrl = process.env.POSTGRES_URL || null;

  // Проверяем, существует ли таблица SystemConfig перед загрузкой значений
  const { checkSystemConfigTable } = await import('@/lib/db/config');
  const tableExists = await checkSystemConfigTable();

  let redisUrl: string | null = null;
  let authSecret: string | null = null;
  let openrouterApiKey: string | null = null;
  let embeddingApiUrl: string | null = null;
  let embeddingModel: string | null = null;
  let embeddingDimensions: string | null = null;
  let telegramBotToken: string | null = null;
  let botToken: string | null = null;

  if (tableExists) {
    const configs = await Promise.all([
      getConfigValue('REDIS_URL'),
      getConfigValue('AUTH_SECRET'),
      getConfigValue('OPENROUTER_API_KEY'),
      getConfigValue('EMBEDDING_API_URL'),
      getConfigValue('EMBEDDING_MODEL'),
      getConfigValue('EMBEDDING_DIMENSIONS'),
      getConfigValue('TELEGRAM_BOT_TOKEN'),
      getConfigValue('BOT_TOKEN'),
    ]);

    [
      redisUrl,
      authSecret,
      openrouterApiKey,
      embeddingApiUrl,
      embeddingModel,
      embeddingDimensions,
      telegramBotToken,
      botToken,
    ] = configs;
  }

  return {
    postgresUrl,
    redisUrl: redisUrl || process.env.REDIS_URL || null,
    authSecret,
    openrouterApiKey,
    embeddingApiUrl,
    embeddingModel,
    embeddingDimensions,
    telegramBotToken,
    botToken,
  };
}
