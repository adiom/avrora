import type { NextRequest } from 'next/server';
import { auth } from '@/app/(auth)/auth';
import { getInboxContacts } from '@/lib/db/queries';

export async function GET(_request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return new Response('Unauthorized', { status: 401 });
    }

    const contacts = await getInboxContacts(session.user.id);

    return Response.json(contacts);
  } catch (error) {
    console.error('Error fetching inbox contacts:', error);
    return new Response('Internal Server Error', { status: 500 });
  }
}
