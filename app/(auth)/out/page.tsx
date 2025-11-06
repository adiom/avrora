'use client';

import { useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function LogoutPage() {
  const router = useRouter();

  const handleLogout = useCallback(async () => {
    await signOut({ redirect: false });
    router.replace('/login');
  }, [router]);

  // Auto-logout after a short delay
  useEffect(() => {
    const timer = setTimeout(() => {
      handleLogout();
    }, 1000); // 1 second delay before auto-logout

    return () => clearTimeout(timer);
  }, [handleLogout]);

  return (
    <div className="flex h-dvh w-screen items-start pt-12 md:pt-0 md:items-center justify-center bg-background">
      <Card className="w-full max-w-md overflow-hidden rounded-2xl">
        <CardHeader className="text-center">
          <CardTitle className="text-xl font-semibold dark:text-zinc-50">
            Выход из приложения
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-center justify-center gap-6 px-4 sm:px-16">
          <p className="text-sm text-gray-500 dark:text-zinc-400 text-center">
            Вы будете автоматически выведены из приложения...
          </p>

          <Button onClick={handleLogout} variant="outline" className="mt-4">
            Выйти сейчас
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
