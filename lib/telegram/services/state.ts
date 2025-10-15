// Сервис для управления состоянием пользователей (Redis + fallback в память)

import type { UserState } from '../types';

// Fallback: хранение состояния в памяти
const memoryStore = new Map<string, UserState>();

/**
 * Получает состояние пользователя
 */
export async function getUserState(telegramId: string): Promise<UserState> {
  const key = `telegram:user:${telegramId}:state`;

  try {
    // Попытка использовать Redis
    if (process.env.REDIS_URL) {
      const { createClient } = await import('redis');
      const client = createClient({ url: process.env.REDIS_URL });
      await client.connect();

      const data = await client.get(key);
      await client.quit();

      if (data) {
        return JSON.parse(data);
      }
    }
  } catch (error) {
    console.warn('Redis недоступен, используем память:', error);
  }

  // Fallback: используем память
  return memoryStore.get(key) || {};
}

/**
 * Сохраняет состояние пользователя
 */
export async function setUserState(
  telegramId: string,
  state: UserState,
): Promise<void> {
  const key = `telegram:user:${telegramId}:state`;

  try {
    // Попытка использовать Redis
    if (process.env.REDIS_URL) {
      const { createClient } = await import('redis');
      const client = createClient({ url: process.env.REDIS_URL });
      await client.connect();

      await client.set(key, JSON.stringify(state), {
        EX: 86400 * 7, // 7 дней
      });
      await client.quit();
      return;
    }
  } catch (error) {
    console.warn('Redis недоступен, используем память:', error);
  }

  // Fallback: используем память
  memoryStore.set(key, state);
}

/**
 * Обновляет часть состояния пользователя
 */
export async function updateUserState(
  telegramId: string,
  updates: Partial<UserState>,
): Promise<void> {
  const currentState = await getUserState(telegramId);
  const newState = { ...currentState, ...updates };
  await setUserState(telegramId, newState);
}

/**
 * Удаляет состояние пользователя
 */
export async function deleteUserState(telegramId: string): Promise<void> {
  const key = `telegram:user:${telegramId}:state`;

  try {
    // Попытка использовать Redis
    if (process.env.REDIS_URL) {
      const { createClient } = await import('redis');
      const client = createClient({ url: process.env.REDIS_URL });
      await client.connect();

      await client.del(key);
      await client.quit();
      return;
    }
  } catch (error) {
    console.warn('Redis недоступен, используем память:', error);
  }

  // Fallback: используем память
  memoryStore.delete(key);
}
