import {
  appendClientMessage,
  appendResponseMessages,
  createDataStream,
  smoothStream,
  streamText,
  type Message,
  type Attachment,
} from 'ai';
import { auth, type UserType } from '@/app/(auth)/auth';
import { type RequestHints, systemPrompt } from '@/lib/ai/prompts';
import {
  createStreamId,
  deleteChatById,
  getChatById,
  getMessageCountByUserId,
  getMessagesByChatId,
  getStreamIdsByChatId,
  saveChat,
  saveMessages,
} from '@/lib/db/queries';
import { generateUUID, getTrailingMessageId } from '@/lib/utils';
import { generateTitleFromUserMessage } from '../../actions';
import { createDocument } from '@/lib/ai/tools/create-document';
import { updateDocument } from '@/lib/ai/tools/update-document';
import { requestSuggestions } from '@/lib/ai/tools/request-suggestions';
import { getWeather } from '@/lib/ai/tools/get-weather';
import { isProductionEnvironment } from '@/lib/constants';
import { mcpDeepresearch } from '@/lib/ai/tools/mcp-deepresearch';
import { myProvider } from '@/lib/ai/providers';
import { entitlementsByUserType } from '@/lib/ai/entitlements';
import { postRequestBodySchema, type PostRequestBody } from './schema';
import { geolocation } from '@vercel/functions';
import {
  createResumableStreamContext,
  type ResumableStreamContext,
} from 'resumable-stream';
import { after } from 'next/server';
import type { Chat } from '@/lib/db/schema';

export const maxDuration = 60;

let globalStreamContext: ResumableStreamContext | null = null;

function getStreamContext() {
  if (!globalStreamContext) {
    try {
      console.log('🔄 Creating resumable stream context...');
      console.log('🔗 Redis URL:', process.env.REDIS_URL || 'not set');
      
      globalStreamContext = createResumableStreamContext({
        waitUntil: after,
      });
      console.log('✅ Resumable stream context created successfully');
    } catch (error: any) {
      if (error.message.includes('REDIS_URL')) {
        console.log(
          '⚠️ Resumable streams are disabled due to missing REDIS_URL',
        );
      } else {
        console.error('❌ Error creating resumable stream context:', error);
        console.error('❌ Error details:', {
          message: error.message,
          code: error.code,
          stack: error.stack
        });
      }
    }
  }

  return globalStreamContext;
}

export async function POST(request: Request) {
  const startTime = performance.now();
  let requestBody: PostRequestBody;

  try {
    const json = await request.json();
    console.log('📥 Received request body:', json);
    requestBody = postRequestBodySchema.parse(json);
  } catch (error) {
    console.error('❌ Invalid request body:', error);
    return new Response('Invalid request body', { status: 400 });
  }

  try {
    const { id, message, selectedChatModel, selectedVisibilityType } =
      requestBody;
    console.log('🤖 Processing request:', {
      id,
      selectedChatModel,
      selectedVisibilityType,
    });

    const session = await auth();
    console.log('👤 Session:', session?.user?.id);

    if (!session?.user) {
      console.error('❌ Unauthorized: No user session');
      return new Response('Unauthorized', { status: 401 });
    }

    const userType: UserType = session.user.type;
    console.log('👤 User type:', userType);

    const messageCount = await getMessageCountByUserId({
      id: session.user.id,
      differenceInHours: 24,
    });
    console.log('📊 Message count:', messageCount);

    if (messageCount > entitlementsByUserType[userType].maxMessagesPerDay) {
      console.error('❌ Rate limit exceeded:', {
        messageCount,
        maxMessages: entitlementsByUserType[userType].maxMessagesPerDay,
      });
      return new Response(
        'You have exceeded your maximum number of messages for the day! Please try again later.',
        {
          status: 429,
        },
      );
    }

    const chat = await getChatById({ id });
    console.log('💬 Chat:', chat?.id);

    if (!chat) {
      console.log('📝 Creating new chat');
      const title = await generateTitleFromUserMessage({
        message,
      });

      await saveChat({
        id,
        userId: session.user.id,
        title,
        visibility: selectedVisibilityType,
      });
    } else {
      if (chat.userId !== session.user.id) {
        console.error('❌ Forbidden: User does not own chat', {
          chatUserId: chat.userId,
          sessionUserId: session.user.id,
        });
        return new Response('Forbidden', { status: 403 });
      }
    }

    const previousMessages = await getMessagesByChatId({ id });
    console.log('💬 Previous messages count:', previousMessages.length);

    const messages = appendClientMessage({
      messages: previousMessages.map((msg) => ({
        id: msg.id,
        role: msg.role as Message['role'],
        content: '', // Пустая строка, так как content устарел
        parts: msg.parts as Message['parts'],
        createdAt: msg.createdAt,
        experimental_attachments: (msg.attachments ?? []) as Attachment[],
      })),
      message,
    });

    const { longitude, latitude, city, country } = geolocation(request);
    console.log('📍 Location:', { longitude, latitude, city, country });

    const requestHints: RequestHints = {
      longitude,
      latitude,
      city,
      country,
    };

    await saveMessages({
      messages: [
        {
          chatId: id,
          id: message.id,
          role: 'user',
          parts: message.parts,
          attachments: message.experimental_attachments ?? [],
          createdAt: new Date(),
        },
      ],
    });

    const streamId = generateUUID();
    console.log('🔄 Stream ID:', streamId);
    await createStreamId({ streamId, chatId: id });

    const stream = createDataStream({
      execute: (dataStream) => {
        const streamStartTime = performance.now();
        console.log('🤖 Starting stream execution');
        console.log('🤖 Selected chat model:', selectedChatModel);
        console.log(
          '🤖 Model provider:',
          myProvider.languageModel(selectedChatModel),
        );

        const baseTools: Array<
          | 'getWeather'
          | 'createDocument'
          | 'updateDocument'
          | 'requestSuggestions'
          | 'mcpDeepresearch'
        > = ['getWeather', 'createDocument', 'updateDocument', 'requestSuggestions'];

        // Enable MCP tool only if configured
        if (process.env.MCP_BASE_URL) {
          baseTools.push('mcpDeepresearch');
        }

        const activeTools =
          selectedChatModel === 'chat-model-reasoning' ? [] : baseTools;
        console.log('🛠️ Active tools:', activeTools);

        const result = streamText({
          model: myProvider.languageModel(selectedChatModel),
          system: systemPrompt({ selectedChatModel, requestHints }),
          messages,
          maxSteps: 5,
          experimental_activeTools: activeTools,
          experimental_transform: smoothStream({ chunking: 'word' }),
          experimental_generateMessageId: generateUUID,
          tools: {
            getWeather,
            mcpDeepresearch,
            createDocument: createDocument({ session, dataStream }),
            updateDocument: updateDocument({ session, dataStream }),
            requestSuggestions: requestSuggestions({
              session,
              dataStream,
            }),
          },
          onFinish: async ({ response }) => {
            const streamEndTime = performance.now();
            console.log(
              '⏱️ Stream execution time:',
              streamEndTime - streamStartTime,
              'ms',
            );
            console.log('✅ Stream finished');
            if (session.user?.id) {
              try {
                const assistantId = getTrailingMessageId({
                  messages: response.messages.filter(
                    (message) => message.role === 'assistant',
                  ),
                });

                if (!assistantId) {
                  throw new Error('No assistant message found!');
                }

                const [, assistantMessage] = appendResponseMessages({
                  messages: [message],
                  responseMessages: response.messages,
                });

                await saveMessages({
                  messages: [
                    {
                      id: assistantId,
                      chatId: id,
                      role: assistantMessage.role,
                      parts: assistantMessage.parts,
                      attachments:
                        assistantMessage.experimental_attachments ?? [],
                      createdAt: new Date(),
                    },
                  ],
                });
              } catch (error) {
                console.error('❌ Failed to save chat:', error);
              }
            }
          },
          experimental_telemetry: {
            isEnabled: isProductionEnvironment,
            functionId: 'stream-text',
          },
        });

        result.consumeStream();

        result.mergeIntoDataStream(dataStream, {
          sendReasoning: true,
        });
      },
      onError: (error) => {
        console.error('❌ Stream error:', error);
        return 'Oops, an error occurred!';
      },
    });

    const endTime = performance.now();
    console.log('⏱️ Total request processing time:', endTime - startTime, 'ms');

    const streamContext = getStreamContext();
    console.log(
      '🔄 Stream context:',
      streamContext ? 'available' : 'not available',
    );

    if (streamContext) {
      return new Response(
        await streamContext.resumableStream(streamId, () => stream),
      );
    } else {
      return new Response(stream);
    }
  } catch (error) {
    console.error('❌ Unhandled error:', error);
    return new Response('An error occurred while processing your request!', {
      status: 500,
    });
  }
}

export async function GET(request: Request) {
  const startTime = performance.now();
  console.log('📥 GET /api/chat request received');
  
  try {
    const streamContext = getStreamContext();
    console.log('🔄 Stream context:', streamContext ? 'available' : 'not available');

    if (!streamContext) {
      console.log('⚠️ No stream context available, returning 204');
      return new Response(null, { status: 204 });
    }

    const { searchParams } = new URL(request.url);
    const chatId = searchParams.get('chatId');
    console.log('💬 Chat ID:', chatId);

    if (!chatId) {
      console.log('❌ No chat ID provided');
      return new Response('id is required', { status: 400 });
    }

    const session = await auth();
    console.log('👤 Session user:', session?.user?.id);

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

    const emptyDataStream = createDataStream({
      execute: () => {},
    });

    console.log('✅ Returning resumable stream');
    const endTime = performance.now();
    console.log('⏱️ GET request processing time:', endTime - startTime, 'ms');

    try {
      console.log('🔄 Calling resumableStream...');
      const stream = await streamContext.resumableStream(recentStreamId, () => emptyDataStream);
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
          stack: streamError.stack
        });
      }
      throw streamError; // Перебрасываем ошибку в основной catch блок
    }
  } catch (error) {
    console.error('❌ Unhandled error in GET /api/chat:', error);
    return new Response('An error occurred while processing your request!', {
      status: 500,
    });
  }
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');

  if (!id) {
    return new Response('Not Found', { status: 404 });
  }

  const session = await auth();

  if (!session?.user?.id) {
    return new Response('Unauthorized', { status: 401 });
  }

  try {
    const chat = await getChatById({ id });

    if (chat.userId !== session.user.id) {
      return new Response('Forbidden', { status: 403 });
    }

    const deletedChat = await deleteChatById({ id });

    return Response.json(deletedChat, { status: 200 });
  } catch (error) {
    console.error(error);
    return new Response('An error occurred while processing your request!', {
      status: 500,
    });
  }
}
