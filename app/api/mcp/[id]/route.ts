import { NextResponse } from 'next/server';
import { auth } from '@/app/(auth)/auth';
import { getUserMcpModules, updateUserMcpModules } from '@/lib/db/queries';
import { guestRegex } from '@/lib/constants';
import type { McpModule } from '@/lib/types/profile';

async function handshakeIfNeeded(module: McpModule, userId: string) {
  if (module.status === 'ready') {
    return module;
  }

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (module.config.authToken) {
      headers.Authorization = `Bearer ${module.config.authToken as string}`;
    }
    const resp = await fetch(module.config.endpoint as string, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/list',
        params: {},
      }),
    });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    const json = await resp.json().catch(() => ({}));
    const listed = json?.result?.tools || json?.tools || [];
    module.status = 'ready';
    module.tools = listed.map((t: any) => ({
      name: t.name,
      description: t.description,
    }));
  } catch (e: any) {
    module.status = 'error';
    module.error = e?.message || 'Handshake error';
  }

  // Сохраняем обновлённый модуль
  const all = await getUserMcpModules({ userId });
  const updated = all.map((m) => (m.id === module.id ? module : m));
  await updateUserMcpModules({ userId, modules: updated });
  return module;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }
    if (guestRegex.test(session.user.email ?? '')) {
      return NextResponse.json({ error: 'GUEST_FORBIDDEN' }, { status: 403 });
    }

    const { method, params: rpcParams } = await request
      .json()
      .catch(() => ({}));
    if (!method || typeof method !== 'string') {
      return NextResponse.json({ error: 'INVALID_METHOD' }, { status: 400 });
    }

    const modules = await getUserMcpModules({ userId: session.user.id });
    const module = modules.find((m) => m.id === id);
    if (!module) {
      return NextResponse.json({ error: 'MODULE_NOT_FOUND' }, { status: 404 });
    }
    if (!module.enabled) {
      return NextResponse.json({ error: 'MODULE_DISABLED' }, { status: 409 });
    }

    // Handshake если ещё не готов
    await handshakeIfNeeded(module, session.user.id);
    if (module.status !== 'ready') {
      return NextResponse.json(
        { error: 'MODULE_NOT_READY', detail: module.error },
        { status: 503 },
      );
    }

    // HTTP proxy
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (module.config.authToken) {
        headers.Authorization = `Bearer ${module.config.authToken as string}`;
      }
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
      return NextResponse.json(json, { status: resp.status });
    } catch (e: any) {
      return NextResponse.json(
        { error: 'HTTP_PROXY_ERROR', detail: e?.message },
        { status: 500 },
      );
    }
  } catch (e: any) {
    return NextResponse.json(
      { error: 'UNHANDLED', detail: e?.message },
      { status: 500 },
    );
  }
}
