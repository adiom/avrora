import { cookies } from 'next/headers';
import { auth } from '@/app/(auth)/auth';
import { redirect } from 'next/navigation';
import { ModelManager } from '@/lib/ai/model-manager';
import { MobileChatPage } from '@/components/mobile/mobile-chat-page';
import { getChatById } from '@/lib/db/queries';

/**
 * Mobile Chat Page - открытие существующего чата по ID
 *
 * Путь: /m/[id]
 */
export default async function MobileChatByIdPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // Требуем аутентификацию
  const session = await auth();

  if (!session) {
    redirect('/login');
  }

  const { id: chatId } = await params;

  // Проверяем существование чата
  const chat = await getChatById({ id: chatId });

  // Если чат не существует или не принадлежит пользователю - редирект
  if (!chat || chat.userId !== session.user.id) {
    redirect('/m');
  }

  // Получаем модель из cookie с валидацией
  const cookieStore = await cookies();
  const modelIdFromCookie = cookieStore.get('chat-model');

  // Используем ModelManager для безопасной санитизации
  const selectedModel = ModelManager.sanitizeCookie(
    modelIdFromCookie?.value,
    session.user.type,
  );

  return (
    <MobileChatPage
      session={session}
      chatId={chatId}
      initialModel={selectedModel}
    />
  );
}
