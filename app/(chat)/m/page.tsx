import { cookies } from 'next/headers';
import { auth } from '@/app/(auth)/auth';
import { redirect } from 'next/navigation';
import { ModelManager } from '@/lib/ai/model-manager';
import { generateUUID } from '@/lib/utils';
import { MobileChatPage } from '@/components/mobile/mobile-chat-page';

/**
 * Mobile Test Page - упрощенная страница для тестирования чата на мобильных устройствах
 *
 * Особенности:
 * - Полная аутентификация через NextAuth
 * - Автоматическое сохранение в БД (Chat, Message_v2)
 * - Поддержка всех Avrora AI tools
 * - AI SDK v5 с полной поддержкой стриминга
 * - Минималистичный дизайн для Chrome/Safari mobile
 * - Умные подсказки из памяти Авроры
 *
 * Путь: /m
 */
export default async function MobileTestPage() {
  // Требуем аутентификацию
  const session = await auth();

  if (!session) {
    redirect('/login');
  }

  // Генерируем UUID для нового чата
  const chatId = generateUUID();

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
