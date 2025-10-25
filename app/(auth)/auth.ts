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

// console.log(
//   'NextAuth конфигурация загружена с AUTH_SECRET:',
//   process.env.AUTH_SECRET ? 'установлен' : 'не установлен',
// );

export type UserType = 'guest' | 'regular';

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
      async authorize({ email }: any) {
        console.log('Авторизация по email (без пароля):', email);

        // Обрабатываем гостевые email адреса
        if (email && email.includes('@guest.local')) {
          console.log('Создание гостевого пользователя');
          return {
            id: `guest-${Date.now()}`,
            email,
            name: 'Гость',
            type: 'guest' as UserType,
          };
        }

        const users = await getUser(email);
        console.log('Найдено пользователей:', users.length);

        if (users.length === 0) {
          console.log('Пользователь не найден');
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
  events: {
    async signOut() {
      // При выходе очищаем все cookies
      if (typeof window !== 'undefined') {
        document.cookie.split(';').forEach((cookie) => {
          const eqPos = cookie.indexOf('=');
          const name =
            eqPos > -1 ? cookie.substr(0, eqPos).trim() : cookie.trim();
          document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/`;
        });
      }
    },
  },
});
