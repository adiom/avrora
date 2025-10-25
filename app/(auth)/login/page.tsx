'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import {
  useActionState,
  useEffect,
  useState,
  startTransition,
  Suspense,
} from 'react';

import { MagicLinkForm } from '@/components/magic-link-form';

import { login, loginWithMagicLink, type LoginActionState } from '../actions';
import { useSession } from 'next-auth/react';
import { isDevelopmentEnvironment } from '@/lib/constants';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [state, formAction] = useActionState<LoginActionState, FormData>(
    login,
    {
      status: 'idle',
    },
  );

  const [magicState, magicFormAction] = useActionState<
    LoginActionState,
    FormData
  >(loginWithMagicLink, {
    status: 'idle',
  });

  const { update: updateSession } = useSession();
  const [loginTriggered, setLoginTriggered] = useState(false);
  const [successHandled, setSuccessHandled] = useState(false);

  // Автоматический вход через Magic Link
  useEffect(() => {
    if (loginTriggered) return;
    const magicEmail = searchParams.get('magic_email');
    if (!magicEmail) return;

    setLoginTriggered(true);
    // Автоматически выполняем вход через Magic Link (один раз)
    const formData = new FormData();
    formData.append('email', magicEmail);
    startTransition(() => {
      magicFormAction(formData);
    });
  }, [searchParams, magicFormAction, loginTriggered]);

  // Автологин при localhost с USER_LOGIN из env
  useEffect(() => {
    console.log('Автологин useEffect запущен');
    console.log('loginTriggered:', loginTriggered);

    // Убираем проверку isDevelopmentEnvironment, проверяем localhost напрямую
    if (loginTriggered) {
      console.log('Автологин пропущен - loginTriggered true');
      return;
    }

    const userLogin = process.env.NEXT_PUBLIC_USER_LOGIN;
    console.log('NEXT_PUBLIC_USER_LOGIN:', userLogin);
    if (!userLogin) {
      console.log('USER_LOGIN не найден');
      return;
    }

    // Проверяем, что приложение запущено локально
    if (typeof window !== 'undefined') {
      console.log('window.location.hostname:', window.location.hostname);
      console.log('window.location.port:', window.location.port);

      // Проверяем localhost, 127.0.0.1 или *.local домены
      const isLocalhost =
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1' ||
        window.location.hostname.startsWith('localhost:') ||
        window.location.hostname.startsWith('127.0.0.1:') ||
        window.location.hostname.endsWith('.local');

      if (isLocalhost) {
        // Проверяем User-Agent для доверенных устройств
        const userAgent = navigator.userAgent;
        console.log('User-Agent:', userAgent);

        // Список доверенных устройств (можно расширить)
        const trustedDevices = [
          'iPhone', // iPhone
          'iPad', // iPad
          'Macintosh', // Mac
          'Windows', // Windows PC
          'Android', // Android
          'Chrome', // Chrome браузер
          'Safari', // Safari браузер
          'Firefox', // Firefox браузер
          // Специфичные устройства (добавь свои)
          'iPhone15,2', // iPhone 14 Pro
          'iPhone15,3', // iPhone 14 Pro Max
          'SM-G998B', // Samsung Galaxy S21 Ultra
          'Pixel 7', // Google Pixel 7
        ];

        const isTrustedDevice = trustedDevices.some((device) =>
          userAgent.includes(device),
        );

        if (isTrustedDevice) {
          console.log(
            'Автологин для доверенного устройства',
            window.location.hostname,
            'с email:',
            userLogin,
            'User-Agent:',
            userAgent,
          );
          setLoginTriggered(true);

          // Автоматически выполняем вход (один раз)
          const formData = new FormData();
          formData.append('email', userLogin);
          startTransition(() => {
            formAction(formData);
          });
        } else {
          console.log('Устройство не в списке доверенных, автологин пропущен');
        }
      } else {
        console.log('Не localhost или *.local, автологин пропущен');
      }
    } else {
      console.log('window не определен');
    }
  }, [formAction, loginTriggered]);

  useEffect(() => {
    if (state.status === 'success' && !successHandled) {
      setSuccessHandled(true);
      updateSession();
      router.push('/');
    }
  }, [state.status, updateSession, router, successHandled]);

  useEffect(() => {
    if (magicState.status === 'success' && !successHandled) {
      setSuccessHandled(true);
      updateSession();
      router.push('/');
    }
  }, [magicState.status, updateSession, router, successHandled]);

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
