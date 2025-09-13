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
    async signIn({ user, account, profile }) {
      console.log('signIn callback вызван:', { user, account, profile });
      console.log('Вход разрешен');
      return true;
    },
  },
} satisfies NextAuthConfig;
