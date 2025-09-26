'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import {
  useActionState,
  useEffect,
  useRef,
  startTransition,
  Suspense,
} from 'react';
import { toast } from '@/components/toast';

import { MagicLinkForm } from '@/components/magic-link-form';

import { login, type LoginActionState } from '../actions';
import { useSession } from 'next-auth/react';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [state, formAction] = useActionState<LoginActionState, FormData>(
    login,
    {
      status: 'idle',
    },
  );

  const { update: updateSession } = useSession();
  const loginTriggeredRef = useRef(false);
  const successHandledRef = useRef(false);

  // Автоматический вход через Magic Link
  useEffect(() => {
    if (loginTriggeredRef.current) return;
    const magicEmail = searchParams.get('magic_email');
    if (!magicEmail) return;

    loginTriggeredRef.current = true;
    // Автоматически выполняем вход (один раз)
    const formData = new FormData();
    formData.append('email', magicEmail);
    formData.append('password', ''); // Пустой пароль для Magic Link
    startTransition(() => {
      formAction(formData);
    });
  }, [searchParams, formAction]);

  useEffect(() => {
    if (state.status === 'failed') {
      toast({ type: 'error', description: 'Ошибка входа через Magic Link!' });
    } else if (state.status === 'invalid_data') {
      toast({
        type: 'error',
        description: 'Ошибка валидации данных!',
      });
    } else if (state.status === 'success' && !successHandledRef.current) {
      successHandledRef.current = true;
      toast({ type: 'success', description: 'Вход выполнен успешно!' });
      updateSession();
      router.push('/');
    }
  }, [state.status, updateSession, router]);

  return (
    <div className="flex h-dvh w-screen items-start pt-12 md:pt-0 md:items-center justify-center bg-background">
      <div className="w-full max-w-md overflow-hidden rounded-2xl flex flex-col gap-12">
        <div className="flex flex-col items-center justify-center gap-2 px-4 text-center sm:px-16">
          <h3 className="text-xl font-semibold dark:text-zinc-50">Вход</h3>
          <p className="text-sm text-gray-500 dark:text-zinc-400">
            Введите email для получения ссылки входа
          </p>
        </div>

        <MagicLinkForm />
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<div>Загрузка...</div>}>
      <LoginContent />
    </Suspense>
  );
}
