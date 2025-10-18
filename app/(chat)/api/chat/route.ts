import {
  appendClientMessage,
  appendResponseMessages,
  createUIMessageStream,
  smoothStream,
  streamText,
  type UIMessage,
  type Attachment,
  stepCountIs,
} from 'ai';
import { auth, type UserType } from '@/app/(auth)/auth';
import { buildSystemPrompt, type PromptContext } from '@/lib/ai/prompts';
import {
  createStreamId,
  deleteChatById,
  getChatById,
  getMessageCountByUserId,
  getMessagesByChatId,
  getStreamIdsByChatId,
  getUserById,
  getUserByTelegramId,
  saveChat,
  saveMessages,
  getRoomContext,
  saveMessageAnalytics,
} from '@/lib/db/queries';
import { generateUUID, getTrailingMessageId } from '@/lib/utils';
import { generateTitleFromUserMessage } from '../../actions';
import { createDocument } from '@/lib/ai/tools/create-document';
import { updateDocument } from '@/lib/ai/tools/update-document';
import { requestSuggestions } from '@/lib/ai/tools/request-suggestions';
import { getWeather } from '@/lib/ai/tools/get-weather';
import { parseUrl } from '@/lib/ai/tools/parse-url';
import { isProductionEnvironment } from '@/lib/constants';
import { mcpDeepresearch } from '@/lib/ai/tools/mcp-deepresearch';
import {
  addToMemory,
  addToAvroraMemory,
  searchMemory,
} from '@/lib/ai/tools/avrora-memory';
import { getLanguageModelId, myProvider } from '@/lib/ai/providers';
import { buildArtifactBrief } from '@/lib/ai/brief';
import { entitlementsByUserType } from '@/lib/ai/entitlements';
import { postRequestBodySchema, type PostRequestBody } from './schema';
import type { MessageAnalyticsData, ToolCallInfo } from '@/lib/types/analytics';
import { geolocation } from '@vercel/functions';
import {
  createResumableStreamContext,
  type ResumableStreamContext,
} from 'resumable-stream';
import { after } from 'next/server';
import type { Chat } from '@/lib/db/schema';
import type { Session } from 'next-auth';

export const maxDuration = 60;

let globalStreamContext: ResumableStreamContext | null = null;

const BOT_AUTH_HEADER = 'x-bot-token';
const TELEGRAM_ID_HEADER = 'x-telegram-id';

// Функция для форматирования текста для Telegram бота
function formatTextForTelegram(text: string): string {
  // Заменяем множественные переносы строк на одинарные
  return text.replace(/\n{2,}/g, '\n');
}

async function getSessionFromRequest(
  request: Request,
): Promise<Session | null> {
  try {
    const token = request.headers.get(BOT_AUTH_HEADER);
    const telegramId = request.headers.get(TELEGRAM_ID_HEADER);

    console.log('🔐 Bot auth debug:', {
      hasToken: !!token,
      tokenPreview: token ? `${token.slice(0, 10)}...` : null,
      hasEnvToken: !!process.env.BOT_TOKEN,
      envTokenPreview: process.env.BOT_TOKEN
        ? `${process.env.BOT_TOKEN.slice(0, 10)}...`
        : null,
      tokensMatch: token === process.env.BOT_TOKEN,
      telegramId,
    });

    if (token && process.env.BOT_TOKEN && token === process.env.BOT_TOKEN) {
      console.log('✅ Bot authentication successful');

      // Если есть telegramId, ищем пользователя по нему
      if (telegramId) {
        try {
          const user = await getUserByTelegramId(telegramId);
          if (user) {
            console.log('👤 Found user by telegramId:', user.id);
            return {
              user: {
                id: user.id,
                type: 'regular' as UserType,
              },
              expires: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
            };
          } else {
            console.log('❌ No user found for telegramId:', telegramId);
            return null;
          }
        } catch (error) {
          console.error('❌ Error finding user by telegramId:', error);
          return null;
        }
      }

      // Если нет telegramId, возвращаем null (не авторизован)
      console.log('❌ No telegramId provided for bot request');
      return null;
    }
  } catch (error) {
    console.error('❌ Bot auth error:', error);
  }

  return await auth();
}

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
          stack: error.stack,
        });
      }
    }
  }

  return globalStreamContext;
}

export async function POST(request: Request) {
  const startTime = performance.now();
  console.log('🔍 Environment check:', {
    BOT_TOKEN: process.env.BOT_TOKEN ? 'SET' : 'NOT SET',
    BOT_USER_ID: process.env.BOT_USER_ID || 'NOT SET',
  });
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
    const { id, message, selectedChatModel, selectedVisibilityType, roomId } =
      requestBody;
    console.log('🤖 Processing request:', {
      id,
      selectedChatModel,
      selectedVisibilityType,
    });

    const session = await getSessionFromRequest(request);
    console.log('👤 Session:', session?.user?.id);

    // Проверяем, является ли запрос от телеграм-бота
    const botToken = request.headers.get(BOT_AUTH_HEADER);
    const envBotToken = process.env.BOT_TOKEN;
    const isBotRequest = botToken === envBotToken;

    console.log('🤖 Bot auth debug:', {
      hasBotToken: !!botToken,
      botTokenPreview: botToken ? `${botToken.slice(0, 10)}...` : null,
      hasEnvToken: !!envBotToken,
      envTokenPreview: envBotToken ? `${envBotToken.slice(0, 10)}...` : null,
      tokensMatch: botToken === envBotToken,
      isBotRequest,
    });

    if (!session?.user) {
      console.error('❌ Unauthorized: No user session');
      return new Response('Unauthorized: No user session found', {
        status: 401,
      });
    }

    const userType: UserType = session.user.type;
    console.log('👤 User type:', userType);

    // Parallelize independent DB calls for lower latency
    const [messageCount, chat, previousMessages, userData, roomContext] =
      await Promise.all([
        getMessageCountByUserId({ id: session.user.id, differenceInHours: 24 }),
        getChatById({ id }),
        getMessagesByChatId({ id }),
        getUserById(session.user.id),
        roomId ? getRoomContext({ roomId, userId: session.user.id }) : null,
      ]);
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

    console.log('💬 Chat:', chat?.id);
    console.log('💬 Chat userId:', chat?.userId);
    console.log('💬 Session userId:', session.user.id);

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
        roomId,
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

    console.log('💬 Previous messages count:', previousMessages.length);

    // Очищаем незавершенные tool calls из истории (от предыдущих ошибок)
    const cleanedPreviousMessages = previousMessages.map((msg) => {
      if (msg.role === 'assistant' && Array.isArray(msg.parts)) {
        console.log(
          '🔍 DEBUG assistant message parts:',
          JSON.stringify(msg.parts, null, 2),
        );

        // Собираем toolCallId всех завершенных tool-result/tool-invocation
        const completedToolCallIds = new Set(
          msg.parts
            .filter(
              (part: any) =>
                part.type === 'tool-result' ||
                (part.type === 'tool-invocation' &&
                  part.toolInvocation?.state === 'result'),
            )
            .map(
              (part: any) => part.toolCallId || part.toolInvocation?.toolCallId,
            )
            .filter(Boolean),
        );

        console.log(
          '✅ Completed tool call IDs:',
          Array.from(completedToolCallIds),
        );

        // Фильтруем части сообщения
        const cleanedParts = msg.parts.filter((part: any) => {
          // Оставляем текстовые части
          if (typeof part === 'string') return true;

          // Проверяем tool-invocation с state: "call" (незавершенный)
          if (
            part.type === 'tool-invocation' &&
            part.toolInvocation?.state === 'call'
          ) {
            const toolCallId = part.toolInvocation.toolCallId;
            const hasResult = completedToolCallIds.has(toolCallId);

            /* FIXME(@ai-sdk-upgrade-v5): The `part.toolInvocation.toolName` property has been removed. Please manually migrate following https://ai-sdk.dev/docs/migration-guides/migration-guide-5-0#tool-part-type-changes-uimessage */
            console.log(
              '🔍 Checking tool-invocation:',
              part.toolInvocation.toolName,
              'toolCallId:',
              toolCallId,
              'hasResult:',
              hasResult,
            );

            if (!hasResult) {
              /* FIXME(@ai-sdk-upgrade-v5): The `part.toolInvocation.toolName` property has been removed. Please manually migrate following https://ai-sdk.dev/docs/migration-guides/migration-guide-5-0#tool-part-type-changes-uimessage */
              console.log(
                '🧹 Removing incomplete tool-invocation:',
                part.toolInvocation.toolName,
                toolCallId,
              );
              return false;
            }
          }

          return true;
        });

        return {
          ...msg,
          parts: cleanedParts,
        };
      }
      return msg;
    });

    /* FIXME(@ai-sdk-upgrade-v5): The `appendClientMessage` option has been removed. Please manually migrate following https://ai-sdk.dev/docs/migration-guides/migration-guide-5-0#message-persistence-changes */
    /* FIXME(@ai-sdk-upgrade-v5): The `experimental_attachments` property has been replaced with the parts array. Please manually migrate following https://ai-sdk.dev/docs/migration-guides/migration-guide-5-0#attachments--file-parts */
    const messages = appendClientMessage({
      messages: cleanedPreviousMessages.map((msg) => ({
        id: msg.id,
        role: msg.role as UIMessage['role'],
        content: '', // Пустая строка, так как content устарел
        parts: msg.parts as UIMessage['parts'],
        createdAt: msg.createdAt,
        experimental_attachments: (msg.attachments ?? []) as Attachment[],
      })),
      message,
    });

    // Включаем инструменты по умолчанию; поведение регулируется инструкциями (prompts)

    const { longitude, latitude, city, country } = geolocation(request);
    console.log('📍 Location:', { longitude, latitude, city, country });

    const requestHints: PromptContext['requestHints'] = {
      longitude,
      latitude,
      city,
      country,
    };

    /* FIXME(@ai-sdk-upgrade-v5): The `experimental_attachments` property has been replaced with the parts array. Please manually migrate following https://ai-sdk.dev/docs/migration-guides/migration-guide-5-0#attachments--file-parts */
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

    // Create stream lazily to shorten POST duration
    const makeStream = () =>
      createUIMessageStream({
        execute: (dataStream) => {
          const streamStartTime = performance.now();
          console.log('🤖 Starting stream execution');
          const resolvedModelId = getLanguageModelId(selectedChatModel);
          console.log('🤖 Selected chat model (key):', selectedChatModel);
          console.log('🤖 Resolved provider model (id):', resolvedModelId);

          // Переменные для сбора аналитики
          let firstTokenTime: number | null = null;
          const streamingLatency: number[] = [];
          const toolCalls: ToolCallInfo[] = [];
          const reasoningSteps: Array<{
            step: number;
            content: string;
            timestamp: number;
          }> = [];

          // For regular chat, use the language model
          const model = myProvider.languageModel(selectedChatModel);

          const baseTools: Array<
            | 'getWeather'
            | 'createDocument'
            | 'updateDocument'
            | 'requestSuggestions'
            | 'parseUrl'
            | 'mcpDeepresearch'
            | 'addToMemory'
            | 'addToAvroraMemory'
            | 'searchMemory'
          > = [
            'getWeather',
            'createDocument',
            'updateDocument',
            'requestSuggestions',
            'parseUrl',
            'addToMemory',
            'addToAvroraMemory',
            'searchMemory',
          ];

          // Enable MCP tool only if configured
          if (process.env.MCP_BASE_URL) {
            baseTools.push('mcpDeepresearch');
          }

          // Отключаем инструменты для запросов от телеграм-бота
          const activeTools = isBotRequest
            ? []
            : selectedChatModel === 'chat-model-reasoning'
              ? []
              : baseTools;

          console.log('🛠️ Active tools:', activeTools);
          console.log('🤖 Bot request detected, tools disabled:', isBotRequest);

          const result = streamText({
            model: model,

            system: buildSystemPrompt({
              type: 'web',
              selectedChatModel,
              requestHints,
              userName: userData?.name || undefined,
              roomContext,
              features: {
                artifacts: true,
                memory: true,
                parseUrl: true,
                weather: true,
              },
            }),

            messages,
            stopWhen: stepCountIs(3),
            experimental_activeTools: activeTools,
            experimental_transform: smoothStream({ chunking: 'word' }),
            experimental_generateMessageId: generateUUID,

            onChunk: ({ chunk }) => {
              const now = performance.now();
              if (!firstTokenTime) {
                firstTokenTime = now;
              }
              streamingLatency.push(now - streamStartTime);
            },

            tools: {
              getWeather,
              parseUrl: parseUrl(),
              mcpDeepresearch,
              addToMemory: addToMemory({ userId: session.user.id }),
              addToAvroraMemory: addToAvroraMemory(),
              searchMemory: searchMemory({ userId: session.user.id }),
              createDocument: createDocument({
                session,
                dataStream,
                defaultBrief: buildArtifactBrief(
                  messages
                    .slice(-8)
                    .map((m) => ({ role: m.role, parts: m.parts ?? [] })),
                ),
              }),
              updateDocument: updateDocument({ session, dataStream }),
              requestSuggestions: requestSuggestions({ session, dataStream }),
              // requestSuggestions подключим позже при явном сценарии улучшения открытого документа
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

                  /* FIXME(@ai-sdk-upgrade-v5): The `appendResponseMessages` option has been removed. Please manually migrate following https://ai-sdk.dev/docs/migration-guides/migration-guide-5-0#message-persistence-changes */
                  const [, assistantMessage] = appendResponseMessages({
                    messages: [message],
                    responseMessages: response.messages,
                  });

                  /* FIXME(@ai-sdk-upgrade-v5): The `experimental_attachments` property has been replaced with the parts array. Please manually migrate following https://ai-sdk.dev/docs/migration-guides/migration-guide-5-0#attachments--file-parts */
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

                  // Сохраняем аналитику сообщения
                  try {
                    const analyticsData: MessageAnalyticsData = {
                      modelId: selectedChatModel,
                      resolvedModelId: resolvedModelId,
                      usage: {
                        inputTokens: 0, // AI SDK не предоставляет usage в response
                        outputTokens: 0,
                        totalTokens: 0,
                      },
                      timing: {
                        total: Math.round(streamEndTime - streamStartTime),
                        firstToken: firstTokenTime
                          ? Math.round(firstTokenTime - streamStartTime)
                          : 0,
                        chunks: streamingLatency,
                      },
                      toolCalls,
                      reasoningSteps:
                        reasoningSteps.length > 0 ? reasoningSteps : undefined,
                      finishReason: 'stop', // AI SDK не предоставляет finishReason в response
                      systemPrompt: buildSystemPrompt({
                        type: 'web',
                        selectedChatModel,
                        requestHints,
                        userName: userData?.name || undefined,
                        roomContext,
                        features: {
                          artifacts: true,
                          memory: true,
                          parseUrl: true,
                          weather: true,
                        },
                      }),
                      params: {
                        temperature: 1.0, // AI SDK не предоставляет параметры, используем дефолтные
                        maxOutputTokens: undefined,
                      },
                    };

                    await saveMessageAnalytics({
                      messageId: assistantId,
                      analytics: analyticsData,
                    });

                    console.log('📊 Message analytics saved');
                  } catch (analyticsError) {
                    console.error(
                      '❌ Failed to save message analytics:',
                      analyticsError,
                    );
                  }
                } catch (error) {
                  console.error('❌ Failed to save chat:', error);
                }
              }
            },

            experimental_telemetry: {
              isEnabled: isProductionEnvironment,
              functionId: 'stream-text',
            }
          });

          result.consumeStream();

          result.mergeIntoUIMessageStream(dataStream, {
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
        await streamContext.resumableStream(streamId, makeStream),
      );
    } else {
      return new Response(makeStream());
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
    console.log(
      '🔄 Stream context:',
      streamContext ? 'available' : 'not available',
    );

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

    const session = await getSessionFromRequest(request);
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

    const emptyDataStream = createUIMessageStream({
      execute: () => {},
    });

    console.log('✅ Returning resumable stream');
    const endTime = performance.now();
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

  const session = await getSessionFromRequest(request);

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
