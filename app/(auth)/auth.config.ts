import type { NextAuthConfig } from 'next-auth';

export const authConfig = {
  pages: {
    signIn: '/login',
    newUser: '/',
  },
  providers: [
    // added later in auth.ts since it requires bcrypt which is only compatible with Node.js
    // while this file is also used in non-Node.js environments
  ],
  callbacks: {
    // Запрещаем вход с гостевой учетной записью
    async signIn({ user, account, profile }) {
      console.log('signIn callback вызван:', { user, account, profile });

      // Проверяем, не является ли email гостевой учетной записью
      if (user?.email?.startsWith('guest-')) {
        console.log('Гостевой доступ заблокирован');
        return '/login?error=GuestAccessDisabled';
      }

      console.log('Вход разрешен');
      return true;
    },
  },
} satisfies NextAuthConfig;
