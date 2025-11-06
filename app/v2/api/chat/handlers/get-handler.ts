import type { Chat } from '@/lib/db/schema';
import { getStreamContext } from '../stream-context';
import { getChatById, getStreamIdsByChatId } from '@/lib/db/queries';
import type { Session } from 'next-auth';

export async function handleGetRequest(request: Request, session: Session) {
  const _startTime = Date.now();

  try {
    const streamContext = getStreamContext();

    if (!streamContext) {
      return new Response(null, { status: 204 });
    }

    const { searchParams } = new URL(request.url);
    const chatId = searchParams.get('chatId');

    if (!chatId) {
      return new Response('id is required', { status: 400 });
    }

    if (!session?.user) {
      return new Response('Unauthorized', { status: 401 });
    }

    let chat: Chat;

    try {
      chat = await getChatById({ id: chatId });
    } catch (error) {
      console.error('❌ Database error fetching chat:', error);
      return new Response('Not found', { status: 404 });
    }

    if (!chat) {
      return new Response('Not found', { status: 404 });
    }

    if (chat.visibility === 'private' && chat.userId !== session.user.id) {
      return new Response('Forbidden', { status: 403 });
    }
    const streamIds = await getStreamIdsByChatId({ chatId });

    if (!streamIds.length) {
      return new Response('No streams found', { status: 404 });
    }

    const recentStreamId = streamIds.at(-1);

    if (!recentStreamId) {
      return new Response('No recent stream found', { status: 404 });
    }

    const emptyDataStream = new ReadableStream({
      start(controller) {
        controller.close();
      },
    });
    const _endTime = Date.now();

    try {
      const stream = await streamContext.resumableStream(
        recentStreamId,
        () => emptyDataStream,
      );

      return new Response(stream, {
        status: 200,
      });
    } catch (streamError: unknown) {
      console.error('❌ Error in resumableStream:', streamError);
      if (streamError instanceof Error) {
        console.error('❌ Stream error details:', {
          message: streamError.message,
          code: (streamError as any).code,
          stack: streamError.stack,
        });
      }
      throw streamError;
    }
  } catch (error) {
    console.error('❌ Unhandled error in GET /api/chat:', error);
    return new Response('An error occurred while processing your request!', {
      status: 500,
    });
  }
}
