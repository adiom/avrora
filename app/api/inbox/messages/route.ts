import type { NextRequest } from 'next/server';
import { auth } from '@/app/(auth)/auth';
import {
  getInboxMessagesByContact,
  markInboxMessagesAsRead,
} from '@/lib/db/queries';

export async function GET(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user) {
      return new Response('Unauthorized', { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const contactId = searchParams.get('contactId');

    if (!contactId) {
      return new Response('contactId is required', { status: 400 });
    }

    const messages = await getInboxMessagesByContact(contactId);

    // Отмечаем сообщения как прочитанные
    await markInboxMessagesAsRead(contactId);

    return Response.json(messages);
  } catch (error) {
    console.error('Error fetching inbox messages:', error);
    return new Response('Internal Server Error', { status: 500 });
  }
}
