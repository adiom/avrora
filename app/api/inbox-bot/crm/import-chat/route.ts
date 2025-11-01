import type { NextRequest } from 'next/server';
import { auth } from '@/app/(auth)/auth';
import {
  getOrCreateInboxContact,
  saveInboxMessage,
  getUserById,
} from '@/lib/db/queries';

interface TelegramExportMessage {
  id: number;
  type: string;
  date: string;
  date_unixtime: string;
  from?: string;
  from_id?: string;
  text: string | Array<{ type: string; text: string }>;
  text_entities?: Array<{ type: string; text: string }>;
}

interface TelegramExport {
  name: string;
  type: string;
  id: number;
  messages: TelegramExportMessage[];
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get('file') as File;
    const contactName = formData.get('contactName') as string;
    const telegramId = formData.get('telegramId') as string;

    if (!file) {
      return Response.json({ error: 'No file provided' }, { status: 400 });
    }

    if (!telegramId) {
      return Response.json(
        { error: 'telegramId is required' },
        { status: 400 },
      );
    }

    // Читаем JSON файл
    const text = await file.text();
    const exportData: TelegramExport = JSON.parse(text);

    console.log('📥 Importing chat:', {
      name: exportData.name,
      messageCount: exportData.messages.length,
    });

    // Получаем пользователя
    const user = await getUserById(session.user.id);
    if (!user) {
      return Response.json({ error: 'User not found' }, { status: 404 });
    }

    // Создаём или получаем контакт
    const contact = await getOrCreateInboxContact({
      userId: session.user.id,
      telegramId,
      username: undefined,
      firstName: contactName || exportData.name,
      lastName: undefined,
    });

    // Импортируем сообщения
    let importedCount = 0;
    const botUsername = user.telegramBotUsername;

    for (const msg of exportData.messages) {
      if (msg.type !== 'message') continue;

      // Определяем текст сообщения
      let messageText = '';
      if (typeof msg.text === 'string') {
        messageText = msg.text;
      } else if (Array.isArray(msg.text)) {
        messageText = msg.text.map((t) => t.text || '').join('');
      }

      if (!messageText.trim()) continue;

      // Определяем направление: если from === имя бота → outgoing, иначе incoming
      const isFromBot = msg.from === botUsername || msg.from === 'Вы';
      const direction = isFromBot ? 'outgoing' : 'incoming';

      // Сохраняем сообщение
      await saveInboxMessage({
        contactId: contact.id,
        direction,
        text: messageText,
        generatedByAurora: false,
      });

      importedCount++;
    }

    console.log('✅ Import complete:', {
      contactId: contact.id,
      imported: importedCount,
    });

    return Response.json({
      success: true,
      contactId: contact.id,
      imported: importedCount,
      total: exportData.messages.length,
    });
  } catch (error) {
    console.error('Error importing chat:', error);
    return Response.json({ error: 'Failed to import chat' }, { status: 500 });
  }
}
