/**
 * MCP Client Cache
 *
 * Кеширует MCP клиенты и их инструменты с 5-минутным TTL,
 * чтобы избежать пересоздания клиентов на каждом запросе.
 *
 * WARNING: Работает только на постоянном сервере (self-hosted).
 * На serverless (Vercel) кеш сбрасывается между запросами.
 */

import { experimental_createMCPClient as createMCPClient } from '@ai-sdk/mcp';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import type { McpModule } from '@/lib/types/profile';

type CachedMCPClient = {
  client: any;
  tools: Record<string, any>;
  createdAt: number;
  moduleId: string;
  moduleName: string;
};

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 минут
const clientCache = new Map<string, CachedMCPClient>();

/**
 * Получить закешированный MCP клиент или создать новый
 */
export async function getCachedMCPClient(
  module: McpModule
): Promise<{ client: any; tools: Record<string, any> }> {
  const now = Date.now();
  const cached = clientCache.get(module.id);

  // Проверяем кеш
  if (cached && now - cached.createdAt < CACHE_TTL_MS) {
    console.log('[MCP][CACHE] HIT', {
      moduleId: module.id,
      name: module.name,
      age: Math.round((now - cached.createdAt) / 1000),
      toolCount: Object.keys(cached.tools).length,
    });
    return { client: cached.client, tools: cached.tools };
  }

  // Кеш промах или истёк TTL
  console.log('[MCP][CACHE] MISS', {
    moduleId: module.id,
    name: module.name,
    reason: cached ? 'expired' : 'not-found',
  });

  // Закрываем старый клиент если есть
  if (cached?.client) {
    try {
      await cached.client.close();
      console.log('[MCP][CACHE] Closed expired client', module.id);
    } catch (error) {
      console.error('[MCP][CACHE] Error closing expired client:', module.id, error);
    }
  }

  // Создаём новый клиент
  console.log('[MCP][CACHE] Creating transport', {
    endpoint: module.config.endpoint,
    hasAuthToken: !!module.config.authToken,
    authTokenPreview: module.config.authToken ? `${module.config.authToken.slice(0, 10)}...` : 'none',
  });

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (module.config.authToken) {
    headers.Authorization = `Bearer ${module.config.authToken}`;
  }

  const transport = new StreamableHTTPClientTransport(new URL(module.config.endpoint), {
    sessionId: `session-${Date.now()}-${module.id}`,
    requestInit: {
      headers,
    },
  });

  const client = await createMCPClient({ transport });
  const tools = await client.tools();

  // Кешируем
  const newEntry: CachedMCPClient = {
    client,
    tools,
    createdAt: now,
    moduleId: module.id,
    moduleName: module.name,
  };
  clientCache.set(module.id, newEntry);

  console.log('[MCP][CACHE] CREATED', {
    moduleId: module.id,
    name: module.name,
    toolCount: Object.keys(tools).length,
  });

  return { client, tools };
}

/**
 * Очистить клиент из кеша (при удалении модуля)
 */
export async function clearMCPClientCache(moduleId: string) {
  const cached = clientCache.get(moduleId);
  if (!cached) return;

  try {
    await cached.client.close();
    console.log('[MCP][CACHE] Cleared', moduleId);
  } catch (error) {
    console.error('[MCP][CACHE] Error clearing:', moduleId, error);
  } finally {
    clientCache.delete(moduleId);
  }
}

/**
 * Очистить все клиенты из кеша
 */
export async function clearAllMCPClients() {
  const entries = Array.from(clientCache.values());
  for (const entry of entries) {
    try {
      await entry.client.close();
      console.log('[MCP][CACHE] Cleared', entry.moduleId);
    } catch (error) {
      console.error('[MCP][CACHE] Error clearing:', entry.moduleId, error);
    }
  }
  clientCache.clear();
}

/**
 * Получить статистику кеша
 */
export function getMCPCacheStats() {
  const now = Date.now();
  const entries = Array.from(clientCache.entries()).map(([id, entry]) => ({
    moduleId: id,
    moduleName: entry.moduleName,
    ageSeconds: Math.round((now - entry.createdAt) / 1000),
    ttlRemainingSeconds: Math.round((CACHE_TTL_MS - (now - entry.createdAt)) / 1000),
    toolCount: Object.keys(entry.tools).length,
  }));

  return {
    totalCached: clientCache.size,
    ttlMinutes: CACHE_TTL_MS / 60000,
    entries,
  };
}
