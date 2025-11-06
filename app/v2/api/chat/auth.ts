import { auth, type UserType } from '@/app/(auth)/auth';
import type { Session } from 'next-auth';

export async function getSessionFromRequest(
  request: Request,
): Promise<Session | null> {
  // Проверяем API KEY из заголовка
  const apiKey = request.headers.get('x-api-key');
  if (apiKey && apiKey === 'YOUR_API_KEY') {
    // Возвращаем фиктивную сессию для API KEY
    return {
      user: {
        id: '207997d7-836b-4691-960a-e13b8fed5eb6',
        type: 'premium' as UserType,
        email: 'adiom@avrora.click',
        name: 'API User',
      },
    } as Session;
  }

  // Fallback на NextAuth
  return await auth();
}
