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

    if (!session?.user) {
      return { status: 'error', message: 'Не авторизован' };
    }

    if (guestRegex.test(session.user.email ?? '')) {
      return {
        status: 'error',
        message: 'Гостевые пользователи не могут добавлять модули',
      };
    }

    const name = formData.get('name') as string;
    const description = formData.get('description') as string;
    const endpoint = formData.get('endpoint') as string;
    const authToken = formData.get('authToken') as string;

    if (!name || !endpoint) {
      return { status: 'error', message: 'Название и endpoint обязательны' };
    }

    const currentModules = await getUserMcpModules({ userId: session.user.id });

    const newModule: McpModule = {
      id: generateUUID(),
      name,
      description: description || undefined,
      config: {
        endpoint,
        authToken: authToken || undefined,
      },
      enabled: true,
      createdAt: new Date(),
    };

    const updatedModules = [...currentModules, newModule];

    await updateUserMcpModules({
      userId: session.user.id,
      modules: updatedModules,
    });

    return { status: 'success', message: 'Модуль добавлен' };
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

    if (!session?.user) {
      return { status: 'error', message: 'Не авторизован' };
    }

    if (guestRegex.test(session.user.email ?? '')) {
      return {
        status: 'error',
        message: 'Гостевые пользователи не могут удалять модули',
      };
    }

    const currentModules = await getUserMcpModules({ userId: session.user.id });
    const updatedModules = currentModules.filter(
      (module) => module.id !== moduleId,
    );

    await updateUserMcpModules({
      userId: session.user.id,
      modules: updatedModules,
    });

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
