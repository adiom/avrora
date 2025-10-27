import type { Chat } from '@/lib/db/schema';
import { getStreamContext } from '../stream-context';
import {
  getChatById,
  getStreamIdsByChatId,
} from '@/lib/db/queries';
import type { Session } from 'next-auth';

export async function handleGetRequest(
  request: Request,
  session: Session
) {
  const startTime = Date.now();
  console.log('📥 GET /v2/api/chat request received');

  try {
    const streamContext = getStreamContext();
    console.log(
      '🔄 Stream context:',
      streamContext ? 'available' : 'not available',
    );

    if (!streamContext) {
      console.log(
        '⚠️ No stream context available (Redis unavailable), returning 204',
      );
      return new Response(null, { status: 204 });
    }

    const { searchParams } = new URL(request.url);
    const chatId = searchParams.get('chatId');
    console.log('💬 Chat ID:', chatId);

    if (!chatId) {
      console.log('❌ No chat ID provided');
      return new Response('id is required', { status: 400 });
    }

    if (!session?.user) {
      console.log('❌ Unauthorized: No user session');
      return new Response('Unauthorized', { status: 401 });
    }

    let chat: Chat;

    try {
      console.log('🔍 Fetching chat from database...');
      chat = await getChatById({ id: chatId });
      console.log('💬 Chat found:', chat?.id, 'visibility:', chat?.visibility);
    } catch (error) {
      console.error('❌ Database error fetching chat:', error);
      return new Response('Not found', { status: 404 });
    }

    if (!chat) {
      console.log('❌ Chat not found in database');
      return new Response('Not found', { status: 404 });
    }

    if (chat.visibility === 'private' && chat.userId !== session.user.id) {
      console.log('❌ Forbidden: User does not own private chat');
      return new Response('Forbidden', { status: 403 });
    }

    console.log('🔍 Fetching stream IDs...');
    const streamIds = await getStreamIdsByChatId({ chatId });
    console.log('🔄 Stream IDs found:', streamIds.length);

    if (!streamIds.length) {
      console.log('❌ No streams found for chat');
      return new Response('No streams found', { status: 404 });
    }

    const recentStreamId = streamIds.at(-1);
    console.log('🔄 Recent stream ID:', recentStreamId);

    if (!recentStreamId) {
      console.log('❌ No recent stream ID found');
      return new Response('No recent stream found', { status: 404 });
    }

    const emptyDataStream = new ReadableStream({
      start(controller) {
        controller.close();
      },
    });

    console.log('✅ Returning resumable stream');
    const endTime = Date.now();
    console.log('⏱️ GET request processing time:', endTime - startTime, 'ms');

    try {
      console.log('🔄 Calling resumableStream...');
      const stream = await streamContext.resumableStream(
        recentStreamId,
        () => emptyDataStream,
      );
      console.log('✅ resumableStream completed successfully');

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