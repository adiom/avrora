'use client';

import { ThemeProvider as NextThemesProvider } from 'next-themes';
import type { ThemeProviderProps } from 'next-themes/dist/types';
import { useEffect } from 'react';
import { useTheme } from 'next-themes';

export function ThemeProvider({ children, ...props }: ThemeProviderProps) {
  return (
    <NextThemesProvider {...props}>
      <AutoTheme>{children}</AutoTheme>
    </NextThemesProvider>
  );
}

function AutoTheme({ children }: { children: React.ReactNode }) {
  const { setTheme } = useTheme();
  useEffect(() => {
    // Автоматическое переключение темы по времени суток
    const update = () => {
      const hour = new Date().getHours();
      setTheme(hour >= 6 && hour < 18 ? 'light' : 'dark');
    };
    update();
    const id = setInterval(update, 60_000);
    return () => clearInterval(id);
  }, [setTheme]);
  return <>{children}</>;
}
