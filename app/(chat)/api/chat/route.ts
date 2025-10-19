import {
  smoothStream,
  streamText,
  convertToCoreMessages as convertToModelMessages,
} from 'ai';
import { fetchModels } from 'tokenlens/fetch';
import { getUsage as getTokenlensUsage } from 'tokenlens/helpers';
// UIMessage тип не нужен непосредственно в этом роуте
import { convertV5MessageToV4 } from '@/lib/convert-messages';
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
  saveChat,
  saveMessages,
  getRoomContext,
  saveMessageAnalytics,
} from '@/lib/db/queries';
import { generateUUID } from '@/lib/utils';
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
import { updateSuggestionsTool } from '@/lib/ai/tools/update-suggestions-tool';
import { generateInterestsFromMemory } from '@/lib/ai/tools/generate-interests-from-memory';
import { getLanguageModelId, myProvider } from '@/lib/ai/providers';
import { buildArtifactBrief } from '@/lib/ai/brief';
import { entitlementsByUserType } from '@/lib/ai/entitlements';
import { postRequestBodySchema, type PostRequestBody } from './schema';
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

// Telegram-специфика вынесена в app/(chat)/api/telegram

async function getSessionFromRequest(
  _request: Request,
): Promise<Session | null> {
  // Веб-роут использует только аутентификацию NextAuth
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
  const startTime = Date.now();
  console.log('🔍 Environment check:', {
    BOT_TOKEN: process.env.BOT_TOKEN ? 'SET' : 'NOT SET',
    BOT_USER_ID: process.env.BOT_USER_ID || 'NOT SET',
  });
  let requestBody: PostRequestBody;

  try {
    const json = await request.json();
    console.log('📥 Received request body:', json);
    try {
      // Пробуем стандартную схему
      requestBody = postRequestBodySchema.parse(json);
    } catch (e) {
      // Fallback: поддержка формы v5 из useChat (id, messages[], trigger)
      console.log('ℹ️ Falling back to v5 body adapter');
      const id = typeof json?.id === 'string' ? json.id : generateUUID();
      const messages = Array.isArray(json?.messages) ? json.messages : [];
      const lastUser = messages.length
        ? messages[messages.length - 1]
        : undefined;

      if (!lastUser || lastUser.role !== 'user') {
        throw e;
      }

      const adapted = {
        id,
        message: {
          id: typeof lastUser.id === 'string' ? lastUser.id : generateUUID(),
          createdAt: new Date(),
          role: 'user' as const,
          parts: Array.isArray(lastUser.parts)
            ? lastUser.parts.filter((p: any) => p?.type === 'text')
            : [{ type: 'text', text: String(lastUser.text ?? '') }],
        },
        selectedChatModel:
          json?.selectedChatModel === 'chat-model' ||
          json?.selectedChatModel === 'chat-model-reasoning'
            ? json.selectedChatModel
            : 'chat-model',
        selectedVisibilityType:
          json?.selectedVisibilityType === 'public' ||
          json?.selectedVisibilityType === 'private'
            ? json.selectedVisibilityType
            : 'private',
        roomId: typeof json?.roomId === 'string' ? json.roomId : undefined,
      } satisfies Record<string, unknown>;

      requestBody = postRequestBodySchema.parse(adapted);
    }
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

    // Запросы телеграм-бота перенесены в /api/telegram
    const isBotRequest = false;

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

    const userEntitlements = entitlementsByUserType[userType];
    const messageCountNum = typeof messageCount === 'number' ? messageCount : 0;
    if (
      userEntitlements &&
      messageCountNum > userEntitlements.maxMessagesPerDay
    ) {
      console.error('❌ Rate limit exceeded:', {
        messageCount,
        maxMessages: userEntitlements.maxMessagesPerDay,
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
        // AI SDK v5: добавляем пустой content для совместимости типов
        message: { ...message, content: '' } as any,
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
                (part.type.startsWith('tool-') &&
                  part.state === 'output-available'),
            )
            .map((part: any) => part.toolCallId)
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
            part.type.startsWith('tool-') &&
            part.state === 'input-available'
          ) {
            const toolCallId = part.toolCallId;
            const hasResult = completedToolCallIds.has(toolCallId);
            const toolName = part.type.replace('tool-', '');

            console.log(
              '🔍 Checking tool-invocation:',
              toolName,
              'toolCallId:',
              toolCallId,
              'hasResult:',
              hasResult,
            );

            if (!hasResult) {
              console.log(
                '🧹 Removing incomplete tool-invocation:',
                toolName,
                toolCallId,
              );
              return false;
            }
          }

          return true;
        });

        // Приводим строки к v5 parts
        return {
          ...msg,
          parts: cleanedParts.map((part: any) =>
            typeof part === 'string' ? { type: 'text', text: part } : part,
          ),
        };
      }
      return msg;
    });

    // Создаем сообщения с parts array
    const uiMessages: any[] = [
      ...cleanedPreviousMessages.map((msg) => ({
        id: msg.id,
        role: msg.role as any,
        parts: msg.parts as any,
        createdAt: msg.createdAt,
      })),
      {
        id: message.id,
        role: 'user' as const,
        parts: message.parts,
      },
    ];

    // Включаем инструменты по умолчанию; поведение регулируется инструкциями (prompts)

    const { longitude, latitude, city, country } = geolocation(request);
    console.log('📍 Location:', { longitude, latitude, city, country });

    const requestHints: PromptContext['requestHints'] = {
      longitude,
      latitude,
      city,
      country,
    };

    // Создаем v5 сообщение
    const v5Message: any = {
      id: message.id,
      role: 'user',
      parts: message.parts,
      createdAt: new Date(),
    };

    // Конвертируем в v4 для сохранения в БД
    const v4Message = convertV5MessageToV4(v5Message);

    await saveMessages({
      messages: [
        {
          chatId: id,
          id: v4Message.id,
          role: v4Message.role,
          parts: v4Message.parts,
          attachments: v4Message.experimental_attachments ?? [],
          createdAt: new Date(),
        },
      ],
    });

    const streamId = generateUUID();
    console.log('🔄 Stream ID:', streamId);
    await createStreamId({ streamId, chatId: id });

    let saved = false;
    const streamStartTime = Date.now();
    let firstTokenTime: number | null = null;
    const streamingLatency: number[] = [];
    let finalMergedUsage: any | undefined;
    const aiAny: any = await import('ai');
    const { createUIMessageStream, JsonToSseTransformStream } = aiAny;
    const uiStream = createUIMessageStream({
      execute: ({ writer: dataStream }: { writer: any }) => {
        const result = streamText({
          model: myProvider.languageModel(selectedChatModel),
          maxSteps: 5, // Ограничиваем количество шагов tool execution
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
          messages: convertToModelMessages(uiMessages as any),
          experimental_activeTools: [
            'getWeather',
            'createDocument',
            'updateDocument',
            'requestSuggestions',
            'parseUrl',
            'addToMemory',
            'addToAvroraMemory',
            'searchMemory',
            'updateSuggestions',
            'generateInterestsFromMemory',
          ],
          experimental_transform: smoothStream({ chunking: 'word' }),
          onChunk: () => {
            const now = Date.now();
            if (!firstTokenTime) firstTokenTime = now;
            streamingLatency.push(now - streamStartTime);
          },
          tools: {
            getWeather,
            parseUrl: parseUrl({ session, dataStream }),
            mcpDeepresearch,
            addToMemory: addToMemory({ userId: session.user.id }),
            addToAvroraMemory: addToAvroraMemory(),
            searchMemory: searchMemory({ userId: session.user.id }),
            createDocument: createDocument({
              session,
              dataStream,
              defaultBrief: buildArtifactBrief(
                uiMessages
                  .slice(-8)
                  .map((m) => ({ role: m.role, parts: m.parts ?? [] })),
              ),
            }),
            updateDocument: updateDocument({ session, dataStream }),
            requestSuggestions: requestSuggestions({ session, dataStream }),
            updateSuggestions: updateSuggestionsTool,
            generateInterestsFromMemory,
          },
          experimental_telemetry: {
            isEnabled: isProductionEnvironment,
            functionId: 'stream-text',
          },
          onFinish: async ({ usage }: { usage: any }) => {
            if (saved) return;
            saved = true;
            try {
              // Обогащаем usage через tokenlens (v5 путь)
              const providers = await fetchModels().catch(() => undefined);
              const modelId = getLanguageModelId(selectedChatModel);
              if (providers && modelId) {
                const summary = getTokenlensUsage({
                  modelId,
                  usage,
                  providers,
                });
                finalMergedUsage = { ...usage, ...summary, modelId };
              } else {
                finalMergedUsage = usage;
              }
              if (finalMergedUsage) {
                dataStream.write({
                  type: 'data',
                  value: [
                    { type: 'data-usage', content: finalMergedUsage },
                    {
                      type: 'data-appendMessage',
                      content: `Модель: ${getLanguageModelId(selectedChatModel)} • Токены: ${Number(finalMergedUsage.totalTokens ?? 0)}`,
                    },
                  ],
                });
              }
            } catch (err) {
              console.error('❌ Error during onFinish (inner):', err);
            }
          },
        });
        console.log('🔄 Consuming result stream...');
        result.consumeStream();
        console.log('✅ Result stream consumed');
        // Merge model stream into UI message stream
        console.log('🔄 Merging UI message stream...');
        dataStream.merge(result.toUIMessageStream({ sendReasoning: true }));
        console.log('✅ UI message stream merged');
      },
      generateId: generateUUID,
      onFinish: async ({ messages }: { messages: any[] }) => {
        console.log(
          '🏁 UI Stream onFinish called with messages:',
          messages.length,
        );
        messages.forEach((msg, i) => {
          console.log(
            `💬 Message ${i}: role=${msg.role}, parts=${msg.parts?.length || 0}`,
          );
          if (msg.parts) {
            msg.parts.forEach((part: any, j: number) => {
              console.log(
                `   Part ${j}: type=${part.type}, ${part.type === 'text' ? `text="${part.text?.slice(0, 50)}..."` : `tool=${part.type}`}`,
              );
            });
          }
        });
        try {
          await saveMessages({
            messages: messages.map((m: any) => ({
              id: m.id,
              chatId: id,
              role: m.role,
              parts: m.parts,
              attachments: [],
              createdAt: new Date(),
            })),
          });

          // Сохраняем аналитику для последнего сообщения ассистента
          const assistant = messages
            .filter((m: any) => m.role === 'assistant')
            .at(-1);
          if (assistant?.id) {
            const streamEndTime = Date.now();

            // Логируем данные для отладки
            console.log('🔍 Analytics data:', {
              finalMergedUsage,
              hasUsage: !!finalMergedUsage,
              totalTokens: finalMergedUsage?.totalTokens,
              promptTokens: finalMergedUsage?.promptTokens,
              completionTokens: finalMergedUsage?.completionTokens,
            });

            // Fallback значения, если usage не определен
            const totalTokens = Number(finalMergedUsage?.totalTokens ?? 0);
            const inputTokens = Number(finalMergedUsage?.promptTokens ?? 0);
            const outputTokens = Number(
              finalMergedUsage?.completionTokens ?? 0,
            );

            // Если нет данных о токенах, попробуем оценить по длине текста
            if (totalTokens === 0 && assistant.parts) {
              const textContent = assistant.parts
                .filter((p: any) => p.type === 'text')
                .map((p: any) => p.text)
                .join('');
              const estimatedTokens = Math.ceil(textContent.length / 4); // Примерная оценка
              console.log(
                '⚠️ No usage data, estimating tokens:',
                estimatedTokens,
              );
            }

            // Создаем system prompt для аналитики
            const systemPrompt = buildSystemPrompt({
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
            });

            await saveMessageAnalytics({
              messageId: assistant.id,
              analytics: {
                modelId: selectedChatModel,
                resolvedModelId: getLanguageModelId(selectedChatModel),
                usage: {
                  promptTokens: inputTokens,
                  completionTokens: outputTokens,
                  totalTokens: totalTokens,
                  reasoningTokens: 0, // TODO: добавить поддержку reasoning токенов
                  cachedInputTokens: 0, // TODO: добавить поддержку кешированных токенов
                },
                contextWindow: {
                  maxTokens: 128000, // TODO: получать из конфига модели
                  usedTokens: totalTokens,
                  utilizationPercent: Math.round((totalTokens / 128000) * 100),
                },
                timing: {
                  total: Math.round(streamEndTime - streamStartTime),
                  firstToken: firstTokenTime
                    ? Math.round(firstTokenTime - streamStartTime)
                    : 0,
                  chunks: streamingLatency,
                },
                toolCalls: [], // TODO: добавить сбор данных о tool calls
                reasoningSteps: [], // TODO: добавить поддержку reasoning steps
                finishReason: 'stop',
                systemPrompt: systemPrompt,
                params: {
                  temperature: 0.7, // TODO: получать из запроса
                  maxOutputTokens: undefined, // TODO: получать из запроса
                },
              },
            });
          }
        } catch (err) {
          console.error('❌ Failed to save messages:', err);
        }
      },
      onError: () => {},
    });

    // Используем новый метод toUIMessageStreamResponse для поддержки reasoning
    // Временно возвращаем старый способ до полной миграции
    const streamContext = getStreamContext();
    const sse = uiStream.pipeThrough(new JsonToSseTransformStream());
    if (streamContext) {
      return new Response(
        await streamContext.resumableStream(streamId, () => sse),
      );
    }
    return new Response(sse);
  } catch (error) {
    console.error('❌ Unhandled error:', error);
    return new Response('An error occurred while processing your request!', {
      status: 500,
    });
  }
}

export async function GET(request: Request) {
  const startTime = Date.now();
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
