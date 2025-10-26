'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import {
  useActionState,
  useEffect,
  useState,
  startTransition,
  Suspense,
} from 'react';
import { motion } from 'framer-motion';
import dynamic from 'next/dynamic';
import { cn } from '@/lib/utils';

import { MagicLinkForm } from '@/components/magic-link-form';

import { login, loginWithMagicLink, type LoginActionState } from '../actions';
import { useSession } from 'next-auth/react';

const PulsingBorder = dynamic(
  () =>
    import('@paper-design/shaders-react').then((mod) => ({
      default: mod.PulsingBorder,
    })),
  { ssr: false },
);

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
  const [isFocused, setIsFocused] = useState(false);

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
    <div className="relative flex h-dvh w-screen items-start pt-12 md:pt-0 md:items-center justify-center bg-background overflow-hidden">
      {/* Background animations around login form */}
      <motion.div
        className="absolute w-full h-full z-0 flex items-center justify-center"
        initial={{ opacity: 0 }}
        animate={{ opacity: isFocused ? 1 : 0.3 }}
        transition={{
          duration: 0.8,
        }}
      >
        <PulsingBorder
          style={{ height: '146.5%', minWidth: '143%' }}
          colorBack="hsl(0, 0%, 0%, 0)"
          roundness={0.18}
          thickness={0}
          softness={0}
          intensity={0.3}
          bloom={2}
          spots={2}
          spotSize={0.25}
          pulse={0}
          smoke={0.35}
          smokeSize={0.4}
          scale={0.7}
          rotation={0}
          offsetX={0}
          offsetY={0}
          speed={1}
          colors={[
            'hsl(25, 95%, 53%)', // Orange Aurora
            'hsl(330, 81%, 60%)', // Pink Aurora
            'hsl(280, 100%, 70%)', // Violet Aurora
            'hsl(200, 100%, 50%)', // Cyan Aurora
            'hsl(180, 100%, 40%)', // Teal Aurora
          ]}
        />
      </motion.div>

      <motion.div 
        className="w-full max-w-md overflow-hidden rounded-2xl flex flex-col gap-12 relative z-10"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="flex flex-col items-center justify-center gap-2 px-4 text-center sm:px-16">
          <motion.h3 
            className="text-xl font-semibold dark:text-zinc-50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2, duration: 0.5 }}
          >
            Вход
          </motion.h3>
          <motion.p 
            className="text-sm text-gray-500 dark:text-zinc-400"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3, duration: 0.5 }}
          >
            Введите email для получения ссылки входа
          </motion.p>
        </div>

        <motion.div
          className="relative bg-white/60 dark:bg-slate-800/60 backdrop-blur-sm rounded-2xl p-4 z-10 shadow-lg border border-orange-200/50 dark:border-slate-600/50"
          animate={{
            borderColor: isFocused ? '#f97316' : '#fed7aa', // Orange-500 : Orange-200
            boxShadow: isFocused
              ? '0 20px 25px -5px rgba(249, 115, 22, 0.1), 0 10px 10px -5px rgba(249, 115, 22, 0.04)'
              : '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
          }}
          transition={{
            duration: 0.6,
            delay: 0.1,
          }}
          style={{
            borderWidth: '1px',
            borderStyle: 'solid',
          }}
        >
          <MagicLinkForm onFocus={() => setIsFocused(true)} onBlur={() => setIsFocused(false)} />
        </motion.div>
      </motion.div>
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
