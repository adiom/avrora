import NextAuth, { type DefaultSession } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { getUser } from '@/lib/db/queries';
import { authConfig } from './auth.config';
import type { DefaultJWT } from 'next-auth/jwt';

// Проверяем наличие AUTH_SECRET
if (!process.env.AUTH_SECRET) {
  throw new Error('AUTH_SECRET не установлен в переменных окружения');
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
  jwt: {
    secret: process.env.AUTH_SECRET,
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
