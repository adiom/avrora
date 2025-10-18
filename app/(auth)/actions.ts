'use server';

import { z } from 'zod/v3';

import { createUser, getUser } from '@/lib/db/queries';

import { signIn } from './auth';

// Для входа через Magic Link допускаем пустой пароль ('')
const loginFormSchema = z.object({
  email: z.string().email(),
  password: z.union([z.literal(''), z.string().min(6)]),
});

// Для регистрации по паролю (если вообще используется) — пароль обязателен
const registerFormSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export interface LoginActionState {
  status: 'idle' | 'in_progress' | 'success' | 'failed' | 'invalid_data';
}

export const login = async (
  _: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> => {
  try {
    const validatedData = loginFormSchema.parse({
      email: formData.get('email'),
      password: formData.get('password'),
    });

    console.log('Попытка входа для email:', validatedData.email);

    const result = await signIn('credentials', {
      email: validatedData.email,
      password: validatedData.password,
      redirect: false,
    });

    console.log('Результат signIn:', result);

    if (result?.error) {
      console.log('Ошибка аутентификации:', result.error);
      return { status: 'failed' };
    }

    return { status: 'success' };
  } catch (error) {
    console.log('Ошибка в login:', error);

    if (error instanceof z.ZodError) {
      return { status: 'invalid_data' };
    }

    return { status: 'failed' };
  }
};

export interface RegisterActionState {
  status:
    | 'idle'
    | 'in_progress'
    | 'success'
    | 'failed'
    | 'user_exists'
    | 'invalid_data';
}

export const register = async (
  _: RegisterActionState,
  formData: FormData,
): Promise<RegisterActionState> => {
  try {
    const validatedData = registerFormSchema.parse({
      email: formData.get('email'),
      password: formData.get('password'),
    });

    const [user] = await getUser(validatedData.email);

    if (user) {
      return { status: 'user_exists' } as RegisterActionState;
    }
    await createUser(validatedData.email, validatedData.password);
    await signIn('credentials', {
      email: validatedData.email,
      password: validatedData.password,
      redirect: false,
    });

    return { status: 'success' };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { status: 'invalid_data' };
    }

    return { status: 'failed' };
  }
};
