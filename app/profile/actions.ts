'use server';

import { auth } from '../(auth)/auth';
import {
  updateUserProfile,
  getUserMcpModules,
  updateUserMcpModules,
  getUserBillingInfo,
} from '@/lib/db/queries';
import { guestRegex } from '@/lib/constants';
import type { McpModule } from '@/lib/types/profile';
import { generateUUID } from '@/lib/utils';
import { spawn } from 'child_process';

export type ProfileActionState = {
  status: 'idle' | 'success' | 'error';
  message?: string;
};

export async function updateProfile(
  prevState: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  try {
    const session = await auth();

    if (!session?.user) {
      return { status: 'error', message: 'Не авторизован' };
    }

    // Проверяем, что это не гость
    if (guestRegex.test(session.user.email ?? '')) {
      return {
        status: 'error',
        message: 'Гостевые пользователи не могут изменять профиль',
      };
    }

    const name = formData.get('name') as string;
    const email = formData.get('email') as string;

    // Валидация
    if (!email || !email.includes('@')) {
      return { status: 'error', message: 'Некорректный email' };
    }

    if (name && name.length > 128) {
      return {
        status: 'error',
        message: 'Имя слишком длинное (максимум 128 символов)',
      };
    }

    await updateUserProfile({
      userId: session.user.id,
      name: name || undefined,
      email,
    });

    return { status: 'success', message: 'Профиль обновлён' };
  } catch (error) {
    console.error('Failed to update profile:', error);
    return { status: 'error', message: 'Ошибка при обновлении профиля' };
  }
}

export async function addMcpModule(
  prevState: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  try {
    const session = await auth();
    if (!session?.user) return { status: 'error', message: 'Не авторизован' };
    if (guestRegex.test(session.user.email ?? '')) {
      return { status: 'error', message: 'Гостевые пользователи не могут добавлять модули' };
    }

    const name = formData.get('name') as string;
    const description = formData.get('description') as string;
    const endpointRaw = formData.get('endpoint') as string; // может быть http URL или stdio:package
    const authToken = formData.get('authToken') as string;

    if (!name || !endpointRaw) {
      return { status: 'error', message: 'Название и endpoint обязательны' };
    }

    const currentModules = await getUserMcpModules({ userId: session.user.id });

    // Определяем транспорт
    let transport: 'http' | 'stdio';
    let status: McpModule['status'] = 'pending';
    let error: string | undefined;
    const tools: McpModule['tools'] = [];

    const config: McpModule['config'] = { authToken: authToken || undefined } as McpModule['config'];

    if (endpointRaw.startsWith('http://') || endpointRaw.startsWith('https://')) {
      transport = 'http';
      config.endpoint = endpointRaw;
    } else if (endpointRaw.startsWith('stdio:')) {
      transport = 'stdio';
      const pkg = endpointRaw.replace('stdio:', '').trim();
      if (!pkg) return { status: 'error', message: 'Не указан пакет после stdio:' };
      config.package = pkg;
    } else {
      return { status: 'error', message: 'Неизвестный формат endpoint (http:// или stdio:pkg)' };
    }

    const newModule: McpModule = {
      id: generateUUID(),
      name,
      description: description || undefined,
      transport,
      status,
      error,
      tools,
      config,
      enabled: true,
      createdAt: new Date(),
    };

    // Вставляем модуль со статусом pending
    let updatedModules = [...currentModules, newModule];
    await updateUserMcpModules({ userId: session.user.id, modules: updatedModules });

    // Handshake
    const updateModule = async (patch: Partial<McpModule>) => {
      updatedModules = updatedModules.map(m => m.id === newModule.id ? { ...m, ...patch } : m);
      await updateUserMcpModules({ userId: session.user.id, modules: updatedModules });
    };

    if (transport === 'http') {
      try {
        const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} });
        const headers: Record<string,string> = { 'Content-Type': 'application/json' };
        if (config.authToken) headers['Authorization'] = `Bearer ${config.authToken}`;
        const resp = await fetch(config.endpoint!, { method: 'POST', headers, body });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const json = await resp.json().catch(() => ({}));
        const listed = json?.result?.tools || json?.tools || [];
        await updateModule({ status: 'ready', tools: listed.map((t: any) => ({ name: t.name, description: t.description })) });
        return { status: 'success', message: 'HTTP MCP модуль добавлен' };
      } catch (e: any) {
        await updateModule({ status: 'error', error: e?.message || 'Handshake ошибка' });
        return { status: 'error', message: 'Ошибка handshake HTTP MCP' };
      }
    } else {
      // stdio запуск
      try {
        const pkg = config.package!;
        // pnpm dlx <pkg>
        const child = spawn('pnpm', ['dlx', pkg], { stdio: ['pipe','pipe','pipe'] });
        config.pid = child.pid;
        await updateModule({ config });

        const jsonrpcMsg = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }) + '\n';
        child.stdin.write(jsonrpcMsg);
        let buffer = '';
        const timeoutMs = 7000;
        const handshake = await new Promise<{ ok: boolean; tools?: any[]; error?: string }>((resolve) => {
          const timer = setTimeout(() => resolve({ ok: false, error: 'Timeout' }), timeoutMs);
          child.stdout.on('data', (chunk) => {
            buffer += chunk.toString();
            // Пытаемся распарсить первое полноценное JSON сообщение
            try {
              const maybe = buffer.trim().split('\n').find(l => l.includes('tools')); // грубо
              if (maybe) {
                const parsed = JSON.parse(maybe);
                clearTimeout(timer);
                const listed = parsed?.result?.tools || parsed?.tools || [];
                resolve({ ok: true, tools: listed });
              }
            } catch (_) { /* ждём */ }
          });
          child.on('error', (err) => { clearTimeout(timer); resolve({ ok: false, error: err.message }); });
          child.stderr.on('data', (d) => { /* можно логировать */ });
        });

        if (handshake.ok) {
          await updateModule({ status: 'ready', tools: handshake.tools?.map(t => ({ name: t.name, description: t.description })) });
          return { status: 'success', message: 'STDIO MCP модуль добавлен' };
        } else {
          await updateModule({ status: 'error', error: handshake.error || 'Handshake fail' });
          return { status: 'error', message: 'Ошибка handshake STDIO MCP' };
        }
      } catch (e: any) {
        await updateModule({ status: 'error', error: e?.message || 'Spawn ошибка' });
        return { status: 'error', message: 'Ошибка запуска STDIO MCP' };
      }
    }
  } catch (error) {
    console.error('Failed to add MCP module:', error);
    return { status: 'error', message: 'Ошибка при добавлении модуля' };
  }
}

export async function removeMcpModule(
  moduleId: string,
): Promise<ProfileActionState> {
  try {
    const session = await auth();
    if (!session?.user) return { status: 'error', message: 'Не авторизован' };
    if (guestRegex.test(session.user.email ?? '')) {
      return { status: 'error', message: 'Гостевые пользователи не могут удалять модули' };
    }

    const currentModules = await getUserMcpModules({ userId: session.user.id });
    const target = currentModules.find(m => m.id === moduleId);
    // Пытаемся завершить stdio процесс
    if (target && target.transport === 'stdio' && target.config.pid) {
      try { process.kill(target.config.pid); } catch (_) { /* игнор */ }
    }

    const updatedModules = currentModules.filter(m => m.id !== moduleId);
    await updateUserMcpModules({ userId: session.user.id, modules: updatedModules });
    return { status: 'success', message: 'Модуль удалён' };
  } catch (error) {
    console.error('Failed to remove MCP module:', error);
    return { status: 'error', message: 'Ошибка при удалении модуля' };
  }
}

export async function toggleMcpModule(
  moduleId: string,
): Promise<ProfileActionState> {
  try {
    const session = await auth();

    if (!session?.user) {
      return { status: 'error', message: 'Не авторизован' };
    }

    if (guestRegex.test(session.user.email ?? '')) {
      return {
        status: 'error',
        message: 'Гостевые пользователи не могут изменять модули',
      };
    }

    const currentModules = await getUserMcpModules({ userId: session.user.id });
    const updatedModules = currentModules.map((module) =>
      module.id === moduleId ? { ...module, enabled: !module.enabled } : module,
    );

    await updateUserMcpModules({
      userId: session.user.id,
      modules: updatedModules,
    });

    return { status: 'success', message: 'Модуль обновлён' };
  } catch (error) {
    console.error('Failed to toggle MCP module:', error);
    return { status: 'error', message: 'Ошибка при обновлении модуля' };
  }
}

export async function getMcpModules(): Promise<McpModule[]> {
  try {
    const session = await auth();

    if (!session?.user) {
      return [];
    }

    return await getUserMcpModules({ userId: session.user.id });
  } catch (error) {
    console.error('Failed to get MCP modules:', error);
    return [];
  }
}

export async function getBillingInfo() {
  try {
    const session = await auth();

    if (!session?.user) {
      return null;
    }

    return await getUserBillingInfo({ userId: session.user.id });
  } catch (error) {
    console.error('Failed to get billing info:', error);
    return null;
  }
}
