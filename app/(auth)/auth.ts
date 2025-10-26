import NextAuth, { type DefaultSession } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { getUser } from '@/lib/db/queries';
import { authConfig } from './auth.config';
import type { DefaultJWT } from 'next-auth/jwt';

// Проверяем наличие AUTH_SECRET
if (!process.env.AUTH_SECRET) {
  // Если AUTH_SECRET не задан, создаем временный для работы setup страницы
  // В production это должно быть задано в переменных окружения
  if (process.env.NODE_ENV === 'development') {
    console.warn(
      'AUTH_SECRET не установлен, используем временный ключ для разработки',
    );
    process.env.AUTH_SECRET = `temp-secret-for-setup-${Math.random().toString(36)}`;
  } else {
    throw new Error('AUTH_SECRET не установлен в переменных окружения');
  }
}

export type UserType = 'regular';

declare module 'next-auth' {
  interface Session extends DefaultSession {
    user: {
      id: string;
      type: UserType;
    } & DefaultSession['user'];
  }

  interface User {
    id?: string;
    email?: string | null;
    type: UserType;
  }
}

declare module 'next-auth/jwt' {
  interface JWT extends DefaultJWT {
    id: string;
    type: UserType;
  }
}

export const {
  handlers: { GET, POST },
  auth,
  signIn,
  signOut,
} = NextAuth({
  ...authConfig,
  secret: process.env.AUTH_SECRET,
  debug: process.env.NODE_ENV === 'development',
  providers: [
    Credentials({
      credentials: {},
      async authorize(credentials) {
        const { email } = credentials as { email?: string };

        if (!email) {
          return null;
        }

        const users = await getUser(email);

        if (users.length === 0) {
          return null;
        }

        const [found] = users;
        return { ...found, type: 'regular' };
      },
    }),
  ],
  session: {
    strategy: 'jwt',
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id as string;
        token.type = user.type;
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.type = token.type;
      }

      return session;
    },
  },
});
