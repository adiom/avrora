'use server';

import { z } from 'zod/v3';

import { signIn } from './auth';

// Вход только по Magic Link — валидируем только email
const loginFormSchema = z.object({
  email: z.string().email(),
});

// Регистрация по паролю удалена — используем только Magic Link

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
    });

    console.log('Попытка входа для email:', validatedData.email);

    const result = await signIn('credentials', {
      email: validatedData.email,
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
