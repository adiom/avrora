import 'server-only';

import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { systemConfig } from './schema';

// Создаём клиент БД только если есть POSTGRES_URL
let client: postgres.Sql | null = null;
let db: ReturnType<typeof drizzle> | null = null;

try {
  if (process.env.POSTGRES_URL) {
    client = postgres(process.env.POSTGRES_URL);
    db = drizzle(client);
  }
} catch (error) {
  console.error('Failed to connect to database:', error);
}

/**
 * Получить значение конфигурации по ключу
 */
export async function getConfigValue(key: string): Promise<string | null> {
  if (!db) {
    return null;
  }

  try {
    const result = await db
      .select({ value: systemConfig.value })
      .from(systemConfig)
      .where(eq(systemConfig.key, key))
      .limit(1);

    return result[0]?.value || null;
  } catch (error) {
    console.error(`Failed to get config value for key "${key}":`, error);
    return null;
  }
}

/**
 * Сохранить значение конфигурации
 */
export async function setConfigValue(
  key: string,
  value: string,
  encrypted = false,
  description?: string,
): Promise<boolean> {
  if (!db) {
    return false;
  }

  try {
    await db
      .insert(systemConfig)
      .values({
        key,
        value,
        encrypted,
        description,
      })
      .onConflictDoUpdate({
        target: systemConfig.key,
        set: {
          value,
          encrypted,
          description,
          updatedAt: new Date(),
        },
      });

    return true;
  } catch (error) {
    console.error(`Failed to set config value for key "${key}":`, error);
    return false;
  }
}

/**
 * Получить все настройки конфигурации
 */
export async function getAllConfig(): Promise<Record<string, string>> {
  if (!db) {
    return {};
  }

  try {
    const results = await db
      .select({
        key: systemConfig.key,
        value: systemConfig.value,
      })
      .from(systemConfig);

    return results.reduce(
      (acc, { key, value }) => {
        if (value) {
          acc[key] = value;
        }
        return acc;
      },
      {} as Record<string, string>,
    );
  } catch (error) {
    console.error('Failed to get all config:', error);
    return {};
  }
}

/**
 * Проверить, настроена ли система
 */
export async function isSystemConfigured(): Promise<boolean> {
  if (!db) {
    return false;
  }

  try {
    // Проверяем наличие обязательных ключей
    const requiredKeys = ['AUTH_SECRET', 'OPENROUTER_API_KEY'];
    const config = await getAllConfig();

    return requiredKeys.every(
      (key) => config[key] && config[key].trim() !== '',
    );
  } catch (error) {
    console.error('Failed to check system configuration:', error);
    return false;
  }
}

/**
 * Проверить подключение к БД
 */
export async function checkDatabaseConnection(): Promise<boolean> {
  if (!client) {
    return false;
  }

  try {
    await client`SELECT 1`;
    return true;
  } catch (error) {
    console.error('Database connection failed:', error);
    return false;
  }
}

/**
 * Проверить подключение к БД с конкретным URL
 */
export async function checkDatabaseConnectionWithUrl(
  url: string,
): Promise<boolean> {
  try {
    const testClient = postgres(url, { max: 1 });
    await testClient`SELECT 1`;
    await testClient.end();
    return true;
  } catch (error) {
    console.error('Database connection failed with URL:', error);
    return false;
  }
}

/**
 * Сгенерировать случайный AUTH_SECRET
 */
export function generateAuthSecret(): string {
  const chars =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < 32; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * Сохранить значение конфигурации с конкретным URL
 */
export async function setConfigValueWithUrl(
  url: string,
  key: string,
  value: string,
  encrypted = false,
  description?: string,
): Promise<boolean> {
  try {
    const testClient = postgres(url, { max: 1 });
    const testDb = drizzle(testClient);

    await testDb
      .insert(systemConfig)
      .values({
        key,
        value,
        encrypted,
        description,
      })
      .onConflictDoUpdate({
        target: systemConfig.key,
        set: {
          value,
          encrypted,
          description,
          updatedAt: new Date(),
        },
      });

    await testClient.end();
    return true;
  } catch (error) {
    console.error(`Failed to set config value for key "${key}":`, error);
    return false;
  }
}

/**
 * Получить клиент БД (для миграций)
 */
export function getDatabaseClient() {
  return client;
}

/**
 * Обновить глобальное подключение к БД
 */
export function updateDatabaseConnection(url: string): void {
  try {
    // Закрываем старое подключение
    if (client) {
      client.end();
    }

    // Создаем новое подключение
    client = postgres(url);
    db = drizzle(client);

    // Обновляем process.env
    process.env.POSTGRES_URL = url;
  } catch (error) {
    console.error('Failed to update database connection:', error);
  }
}

/**
 * Получить экземпляр Drizzle (для миграций)
 */
export function getDatabase() {
  return db;
}

/**
 * Проверить существование таблицы SystemConfig
 */
export async function checkSystemConfigTable(): Promise<boolean> {
  if (!db) {
    return false;
  }

  try {
    // Проверяем, существует ли таблица SystemConfig
    const result = await db.execute(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'SystemConfig'
      );
    `);

    return result[0]?.exists === true;
  } catch (error) {
    console.error('Failed to check SystemConfig table:', error);
    return false;
  }
}
