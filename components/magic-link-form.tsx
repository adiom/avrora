'use client';

import { useState, useActionState } from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/toast';
import {
  createMagicLink,
  type CreateMagicLinkState,
} from '@/app/(auth)/actions';

export function MagicLinkForm() {
  const [email, setEmail] = useState('');
  const [state, formAction] = useActionState<CreateMagicLinkState, FormData>(
    createMagicLink,
    {
      status: 'idle',
    },
  );

  const isSuccess = state.status === 'success';
  const isLoading = state.status === 'in_progress';
  const magicLink = state.magicLink;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('email', email);
    formAction(formData);
  };

  // Показываем toast при ошибках
  if (state.status === 'failed' || state.status === 'invalid_data') {
    toast({
      type: 'error',
      description: state.message || 'Ошибка создания Magic Link',
    });
  } else if (state.status === 'success') {
    toast({
      type: 'success',
      description: state.message || 'Magic Link создан успешно',
    });
  }

  if (isSuccess) {
    return (
      <div className="space-y-4 text-center px-4 sm:px-16">
        <div className="rounded-md bg-green-50 p-4 dark:bg-green-900/20">
          <div className="text-sm text-green-700 dark:text-green-200">
            ✅ Magic link создан для {email}
          </div>
        </div>

        {magicLink ? (
          <div className="space-y-3">
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Режим разработки - перейдите по ссылке:
            </p>
            <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-md">
              <a
                href={magicLink}
                className="text-sm text-blue-600 dark:text-blue-400 hover:underline break-all"
                target="_self"
              >
                {magicLink}
              </a>
            </div>
            <Button
              type="button"
              onClick={() => {
                window.location.href = magicLink;
              }}
              className="w-full"
            >
              Войти через Magic Link
            </Button>
          </div>
        ) : (
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Проверьте почту и перейдите по ссылке для входа
          </p>
        )}

        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setEmail('');
            // Сброс состояния через повторную инициализацию
            window.location.reload();
          }}
          className="w-full"
        >
          Создать новую ссылку
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 px-4 sm:px-16">
      <div className="space-y-1">
        <Label htmlFor="magic-email" className="text-sm font-medium">
          Email
        </Label>
        <Input
          id="magic-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="your@email.com"
          className="mt-1 block w-full appearance-none rounded-md border border-gray-300 px-3 py-2 placeholder-gray-400 shadow-sm focus:border-black focus:outline-none focus:ring-black dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50 sm:text-sm"
          disabled={isLoading}
        />
      </div>

      <Button type="submit" className="w-full" disabled={isLoading}>
        {isLoading ? 'Создание ссылки...' : 'Создать Magic Link'}
      </Button>
    </form>
  );
}
