import {
  deleteChatById,
  killChatById,
  getChatById,
} from '@/lib/db/queries';
import type { Session } from 'next-auth';

export async function handleDeleteRequest(
  request: Request,
  session: Session
) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  const kill = searchParams.get('kill') === 'true';

  if (!id) {
    return new Response('Not Found', { status: 404 });
  }

  if (!session?.user?.id) {
    return new Response('Unauthorized', { status: 401 });
  }

  try {
    const chat = await getChatById({ id });

    if (chat.userId !== session.user.id) {
      return new Response('Forbidden', { status: 403 });
    }

    const deletedChat = kill
      ? await killChatById({ id })
      : await deleteChatById({ id });

    return Response.json(deletedChat, { status: 200 });
  } catch (error) {
    console.error(error);
    return new Response('An error occurred while processing your request!', {
      status: 500,
    });
  }
}