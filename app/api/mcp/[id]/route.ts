import { NextResponse } from 'next/server';
import { auth } from '@/app/(auth)/auth';
import { getUserMcpModules, updateUserMcpModules } from '@/lib/db/queries';
import { guestRegex } from '@/lib/constants';
import type { McpModule } from '@/lib/types/profile';
import { spawn } from 'child_process';

/**
 * Глобальный реестр stdio процессов.
 * WARNING: Работает только на постоянном Node окружении (self-hosted). На serverless не сохранит состояние.
 */
const processRegistry: Map<string, { child: ReturnType<typeof spawn>; buffer: string }> = new Map();

function ensureStdioProcess(module: McpModule) {
  if (module.transport !== 'stdio' || !module.config.package) return null;

  const existing = processRegistry.get(module.id);
  if (existing && !existing.child.killed) {
    return existing;
  }

  const child = spawn('pnpm', ['dlx', module.config.package as string], {
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  const entry = { child, buffer: '' };
  processRegistry.set(module.id, entry);

  child.stdout.on('data', (chunk) => {
    entry.buffer += chunk.toString();
  });
  child.on('exit', () => {
    processRegistry.delete(module.id);
  });

  return entry;
}

async function handshakeIfNeeded(module: McpModule, userId: string) {
  if (module.status === 'ready') return module;
  if (module.transport === 'http') {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (module.config.authToken) headers.Authorization = `Bearer ${module.config.authToken as string}`;
      const resp = await fetch(module.config.endpoint as string, {
        method: 'POST',
        headers,
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
      });
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      const json = await resp.json().catch(() => ({}));
      const listed = json?.result?.tools || json?.tools || [];
      module.status = 'ready';
      module.tools = listed.map((t: any) => ({ name: t.name, description: t.description }));
    } catch (e: any) {
      module.status = 'error';
      module.error = e?.message || 'Handshake error';
    }
  } else if (module.transport === 'stdio') {
    try {
      const entry = ensureStdioProcess(module);
      if (!entry) {
        module.status = 'error';
        module.error = 'Spawn failed';
      } else {
        // Отправляем запрос tools/list
        entry.child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }) + '\n');
        const result = await new Promise<{ ok: boolean; tools?: any[]; error?: string }>((resolve) => {
          const timeout = setTimeout(() => resolve({ ok: false, error: 'Timeout' }), 6000);
          const checkInterval = setInterval(() => {
            const lines = entry.buffer.trim().split('\n');
            const candidate = lines.find(l => l.includes('"tools"'));
            if (candidate) {
              try {
                const parsed = JSON.parse(candidate);
                clearTimeout(timeout);
                clearInterval(checkInterval);
                const listed = parsed?.result?.tools || [];
                resolve({ ok: true, tools: listed });
              } catch (_) { /* ignore parse error */ }
            }
          }, 250);
        });
        if (result.ok) {
          module.status = 'ready';
          module.tools = result.tools?.map(t => ({ name: t.name, description: t.description }));
          module.config.pid = entry.child.pid;
        } else {
          module.status = 'error';
          module.error = result.error || 'Handshake fail';
        }
      }
    } catch (e: any) {
      module.status = 'error';
      module.error = e?.message || 'Handshake exception';
    }
  }

  // Сохраняем обновлённый модуль
  const all = await getUserMcpModules({ userId });
  const updated = all.map(m => (m.id === module.id ? module : m));
  await updateUserMcpModules({ userId, modules: updated });
  return module;
}

export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    if (guestRegex.test(session.user.email ?? '')) {
      return NextResponse.json({ error: 'GUEST_FORBIDDEN' }, { status: 403 });
    }

    const { method, params: rpcParams } = await request.json().catch(() => ({}));
    if (!method || typeof method !== 'string') {
      return NextResponse.json({ error: 'INVALID_METHOD' }, { status: 400 });
    }

    const modules = await getUserMcpModules({ userId: session.user.id });
    const module = modules.find(m => m.id === params.id);
    if (!module) return NextResponse.json({ error: 'MODULE_NOT_FOUND' }, { status: 404 });
    if (!module.enabled) return NextResponse.json({ error: 'MODULE_DISABLED' }, { status: 409 });

    // Handshake если ещё не готов
    await handshakeIfNeeded(module, session.user.id);
    if (module.status !== 'ready') {
      return NextResponse.json({ error: 'MODULE_NOT_READY', detail: module.error }, { status: 503 });
    }

    if (module.transport === 'http') {
      // Проксируем
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (module.config.authToken) headers.Authorization = `Bearer ${module.config.authToken as string}`;
        const resp = await fetch(module.config.endpoint as string, {
          method: 'POST',
            headers,
          body: JSON.stringify({
            jsonrpc: '2.0',
            id: Date.now(),
            method,
            params: rpcParams || {},
          }),
        });
        const json = await resp.json().catch(() => ({}));
        // Логируем сырой ответ для диагностики
        console.log('[MCP HTTP RAW]', { moduleId: module.id, method, topKeys: Object.keys(json) });
        return NextResponse.json(json, { status: resp.status });
      } catch (e: any) {
        return NextResponse.json({ error: 'HTTP_PROXY_ERROR', detail: e?.message }, { status: 500 });
      }
    } else {
      // STDIO вызов
      const entry = ensureStdioProcess(module);
      if (!entry) {
        return NextResponse.json({ error: 'PROCESS_NOT_AVAILABLE' }, { status: 500 });
      }

      const reqObj = {
        jsonrpc: '2.0',
        id: Date.now(),
        method,
        params: rpcParams || {},
      };
      entry.child.stdin.write(JSON.stringify(reqObj) + '\n');

      const response = await new Promise<{ data?: any; error?: string }>((resolve) => {
        const timeout = setTimeout(() => resolve({ error: 'Timeout' }), 10000);
        const startBufferLen = entry.buffer.length;
        const interval = setInterval(() => {
          const slice = entry.buffer.slice(startBufferLen);
            const lines = slice.trim().split('\n').filter(Boolean);
          const match = lines.find(l => {
            try {
              const parsed = JSON.parse(l);
              return parsed.id === reqObj.id;
            } catch {
              return false;
            }
          });
          if (match) {
            clearTimeout(timeout);
            clearInterval(interval);
            try {
              const parsed = JSON.parse(match);
              resolve({ data: parsed });
            } catch (e: any) {
              resolve({ error: e?.message || 'Parse error' });
            }
          }
        }, 250);
      });

      if (response.error) {
        return NextResponse.json({ error: 'STDIO_CALL_ERROR', detail: response.error }, { status: 500 });
      }
      return NextResponse.json(response.data, { status: 200 });
    }
  } catch (e: any) {
    return NextResponse.json({ error: 'UNHANDLED', detail: e?.message }, { status: 500 });
  }
}