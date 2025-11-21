import type { DefaultSession } from 'next-auth';
import type { NextAuthConfig } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import Yandex from 'next-auth/providers/yandex';
import type { DefaultJWT } from 'next-auth/jwt';

import { db, getUser } from '@/lib/db/queries';
import { user as userTable } from '@/lib/db/schema';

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

function ensureAuthSecret() {
  if (process.env.AUTH_SECRET) {
    return process.env.AUTH_SECRET;
  }

  if (process.env.NODE_ENV === 'development') {
    console.warn(
      'AUTH_SECRET не установлен, используем временный ключ для разработки',
    );
    const tempSecret = `temp-secret-for-setup-${Math.random().toString(36)}`;
    process.env.AUTH_SECRET = tempSecret;
    return tempSecret;
  }

  throw new Error('AUTH_SECRET не установлен в переменных окружения');
}

const authSecret = ensureAuthSecret();

const yandexClientId = process.env.AUTH_YANDEX_CLIENT_ID;
const yandexClientSecret = process.env.AUTH_YANDEX_CLIENT_SECRET;

export const authConfig = {
  pages: {
    signIn: '/login',
    newUser: '/',
  },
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
    ...(yandexClientId && yandexClientSecret
      ? [
          Yandex({
            clientId: yandexClientId,
            clientSecret: yandexClientSecret,
          }),
        ]
      : []),
  ],
  session: {
    strategy: 'jwt',
  },
  callbacks: {
    async signIn({ user }) {
      if (!user?.email) {
        console.warn('[auth] signIn blocked: user email missing');
        return false;
      }

      try {
        const existingUsers = await getUser(user.email);

        if (existingUsers.length > 0) {
          const [existing] = existingUsers;
          user.id = existing.id;
          user.type = 'regular';

          return true;
        }

        const database = db;

        if (!database) {
          console.error('[auth] signIn failed: database is not configured');
          return false;
        }

        const [created] = await database
          .insert(userTable)
          .values({
            email: user.email,
            name: user.name ?? null,
          })
          .returning({ id: userTable.id });

        if (!created) {
          console.error(
            '[auth] signIn failed: user creation returned empty result',
          );
          return false;
        }

        user.id = created.id;
        user.type = 'regular';

        return true;
      } catch (error) {
        console.error('[auth] signIn failed to upsert user', error);
        return false;
      }
    },
    jwt({ token, user }) {
      if (user) {
        if (user.id) {
          token.id = user.id as string;
        }

        token.type =
          (user as { type?: UserType }).type ?? token.type ?? 'regular';
      }

      if (!token.type) {
        token.type = 'regular';
      }

      return token;
    },
    session({ session, token }) {
      if (session.user) {
        if (token.id) {
          session.user.id = token.id;
        }

        session.user.type = (token.type as UserType) ?? 'regular';
      }

      return session;
    },
  },
  secret: authSecret,
  debug: process.env.NODE_ENV === 'development',
} satisfies NextAuthConfig;
