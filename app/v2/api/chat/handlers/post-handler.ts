import { streamText, convertToModelMessages, stepCountIs } from 'ai';
import { convertV5MessageToV4 } from '@/lib/convert-messages';
import type { UIMessage } from '@/lib/types/messages';
import { buildSystemPrompt, type PromptContext } from '@/lib/ai/prompts';
import {
  createStreamId,
  getChatById,
  getMessageCountByUserId,
  getMessagesByChatId,
  getUserById,
  saveChat,
  saveMessages,
  // getAreaContext, // DISABLED: Area removed
  saveMessageAnalytics,
} from '@/lib/db/queries';
import { generateUUID } from '@/lib/utils';
import { generateTitleFromUserMessage } from '@/app/(chat)/actions';
import { entitlementsByUserType } from '@/lib/ai/entitlements';
import { postRequestBodySchema, type PostRequestBody } from '../schema';
import { geolocation } from '@vercel/functions';
import { getLanguageModelId, myProvider } from '@/lib/ai/providers';
import type { Session } from 'next-auth';
import { user } from '@/lib/db/schema';
import { db } from '@/lib/db/queries';
import { isProductionEnvironment } from '@/lib/constants';
import { createToolsConfig } from '../tools-config';
import { processMessages } from '../message-processor';
import { createAnalyticsData } from '../analytics-processor';
import type { FinalModelData } from '../types';

export async function handlePostRequest(
  request: Request,
  session: Session,
  streamContext: any,
) {
  const startTime = Date.now();
  let requestBody: PostRequestBody;

  try {
    const body = await request.text();

    if (!body.trim()) {
      throw new Error('Empty request body');
    }

    const json = JSON.parse(body);
    try {
      requestBody = postRequestBodySchema.parse(json);
    } catch (_e) {
      // Fallback для v5 формата
      requestBody = adaptV5Body(json);
    }
  } catch (error) {
    console.error('❌ Invalid request body:', error);
    return new Response('Invalid request body', { status: 400 });
  }

  const { id, message, selectedChatModel, selectedVisibilityType, areaId } =
    requestBody;
  const userType: UserType = session.user.type;

  // Параллельные вызовы к БД для уменьшения задержки
  const [messageCount, chat, previousMessages, userData] =
    await Promise.all([
      getMessageCountByUserId({ id: session.user.id, differenceInHours: 24 }),
      getChatById({ id }),
      getMessagesByChatId({ id }),
      getUserById(session.user.id),
      // areaId ? getAreaContext({ areaId, userId: session.user.id }) : null, // DISABLED: Area removed
    ]);
  const areaContext = null; // DISABLED: Area removed

  // Проверка лимитов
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
      { status: 429 },
    );
  }

  // Создаем/обновляем чат
  try {
    await ensureChatExists({
      id,
      session,
      chat,
      message,
      selectedVisibilityType,
      areaId,
    });
  } catch (error) {
    console.error('❌ Error ensuring chat exists:', error);
    return new Response('Forbidden', { status: 403 });
  }

  // Обработка сообщений
  const cleanedPreviousMessages = processMessages(previousMessages);
  const uiMessages: UIMessage[] = prepareUIMessages(
    cleanedPreviousMessages,
    message,
  );

  // Сохраняем пользовательское сообщение
  await saveUserMessage(message, id);

  // Подготовка данных для стриминга
  const streamId = generateUUID();
  await createStreamId({ streamId, chatId: id });

  const { longitude, latitude, city, country } = geolocation(request);
  const requestHints: PromptContext['requestHints'] = {
    longitude,
    latitude,
    city,
    country,
  };

  const systemPrompt = buildSystemPrompt({
    type: 'web',
    selectedChatModel,
    requestHints,
    userName: userData?.name || undefined,
    areaContext,
    features: {
      artifacts: true,
      memory: true,
      parseUrl: false,
      weather: true,
    },
  });

  // Настройка инструментов
  const toolsConfig = createToolsConfig(session);

  // Параметры для аналитики
  let firstTokenTime: number | null = null;
  const streamingLatency: number[] = [];
  let finalModelData: FinalModelData | undefined;

  const result = streamText({
    model: myProvider.languageModel(selectedChatModel),
    system: systemPrompt,
    messages: convertToModelMessages(uiMessages as any),
    temperature: 0.7,
    stopWhen: stepCountIs(5),
    onChunk: () => {
      const now = Date.now();
      if (!firstTokenTime) {
        firstTokenTime = now;
      }
      streamingLatency.push(now - startTime);
    },
    tools: toolsConfig,
    experimental_telemetry: {
      isEnabled: isProductionEnvironment,
      functionId: 'stream-text',
    },
  });

  // Возвращаем стриминг ответ
  return createStreamingResponse(
    result,
    uiMessages,
    streamContext,
    streamId,
    (analyticsData: any) => {
      finalModelData = analyticsData;
    },
    async (responseMessage: any) => {
      // Сохраняем аналитику
      if (responseMessage?.id && responseMessage.role === 'assistant') {
        const streamEndTime = Date.now();
        const analyticsData = createAnalyticsData({
          responseMessage,
          finalModelData,
          selectedChatModel,
          systemPrompt,
          streamingLatency,
          firstTokenTime,
          startTime,
          streamEndTime,
        });

        await saveMessageAnalytics({
          messageId: responseMessage.id,
          analytics: analyticsData,
        });
      }
    },
  );
}

// Вспомогательные функции
function adaptV5Body(json: any): PostRequestBody {
  const id =
    typeof json?.id === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      json.id,
    )
      ? json.id
      : generateUUID();
  const messages = Array.isArray(json?.messages) ? json.messages : [];
  const lastUser = messages.length ? messages[messages.length - 1] : undefined;

  if (!lastUser || lastUser.role !== 'user') {
    throw new Error('Invalid v5 body format');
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
    selectedChatModel: json?.selectedChatModel || 'chat-model',
    selectedVisibilityType:
      json?.selectedVisibilityType === 'public' ||
      json?.selectedVisibilityType === 'private'
        ? json.selectedVisibilityType
        : 'private',
    areaId: typeof json?.areaId === 'string' ? json.areaId : undefined,
  } satisfies Record<string, unknown>;

  return postRequestBodySchema.parse(adapted);
}

async function ensureChatExists({
  id,
  session,
  chat,
  message,
  selectedVisibilityType,
  areaId,
}: any) {
  // Ensure user exists in database
  const userData = await getUserById(session.user.id);
  if (!userData) {
    await db
      .insert(user)
      .values({
        id: session.user.id,
        email: session.user.email || `user-${session.user.id}@unknown`,
      })
      .onConflictDoNothing();
  }

  if (!chat) {
    const title = await generateTitleFromUserMessage({
      message: { ...message, content: '' } as any,
    });

    await saveChat({
      id,
      userId: session.user.id,
      title,
      visibility: selectedVisibilityType,
      areaId,
    });
  } else if (chat.userId !== session.user.id) {
    throw new Error('Forbidden: User does not own chat');
  }
}

async function saveUserMessage(message: any, chatId: string) {
  await saveMessages({
    messages: [
      {
        id: message.id,
        chatId,
        role: 'user',
        parts: message.parts,
        createdAt: new Date(),
        attachments: message.attachments || [],
      },
    ],
  });
}

function prepareUIMessages(
  previousMessages: any[],
  currentMessage: any,
): UIMessage[] {
  return [
    ...previousMessages.map((msg) => {
      // Check if the message already has the expected structure to avoid double processing
      if (!msg.parts) {
        // If parts don't exist, use the legacy structure
        return msg;
      }

      return {
        id: msg.id,
        role: msg.role as 'user' | 'assistant' | 'system',
        parts: msg.parts.map((part: any) => processPart(part)),
        createdAt: msg.createdAt,
      };
    }),
    {
      id: currentMessage.id,
      role: 'user' as const,
      parts: currentMessage.parts.map((part: any) => processPart(part)),
      createdAt: currentMessage.createdAt,
    },
  ];
}

function processPart(part: any) {
  if (part.type === 'text') {
    return { type: 'text' as const, text: part.text };
  }
  if (part.type === 'reasoning') {
    return {
      type: 'reasoning' as const,
      text: part.reasoning || part.details?.[0]?.text || '',
    };
  }
  if (part.type === 'file') {
    return {
      type: 'file' as const,
      url: part.file?.url || '',
      mediaType: part.file?.mediaType || 'text/plain',
    };
  }
  // Handle legacy tool-call format to convert to AI SDK v5 format
  if (part.type === 'tool-call') {
    // Convert legacy tool-call to the expected format
    const toolName = part.toolName || 'unknown';
    return {
      type: `tool-${toolName}` as const,
      toolCallId: part.toolCallId || generateUUID(),
      args: part.args || part.input || {},
      state: 'input-available' as const,
    };
  }
  // Handle legacy tool-result format
  if (part.type === 'tool-result' || part.type === 'tool') {
    // For tool-result, we need toolCallId and output
    return {
      type: 'tool-result' as const,
      toolCallId: part.toolCallId || generateUUID(),
      toolName: part.toolName || 'unknown',
      state: 'output-available' as const,
      output: part.output || part.result || {},
    };
  }
  // Handle any tool- prefixed types that might be incorrectly formatted
  if (typeof part.type === 'string' && part.type.startsWith('tool-')) {
    return part;
  }
  return part;
}

function createStreamingResponse(
  result: any,
  uiMessages: UIMessage[],
  streamContext: any,
  streamId: string,
  onModelData: (data: any) => void,
  onFinish: (responseMessage: any) => Promise<void>,
) {
  if (streamContext) {
    return new Response(
      streamContext.resumableStream(streamId, async () => {
        const response = result.toUIMessageStreamResponse({
          originalMessages: uiMessages,
          generateMessageId: generateUUID,
          messageMetadata: ({ part }) => {
            if (part.type === 'finish') {
              const finalModelData = {
                usage: part.totalUsage,
                text: part.text,
                reasoning: part.reasoning,
                sources: part.sources || [],
                files: part.files || [],
                toolCalls: part.toolCalls || [],
                toolResults: part.toolResults || [],
                finishReason: part.finishReason,
                response: part.response,
                warnings: part.warnings || [],
                providerMetadata: part.providerMetadata || {},
                modelId: getLanguageModelId('chat-model'), // нужно будет передавать реальный ID
                resolvedModelId: getLanguageModelId('chat-model'),
              };

              onModelData(finalModelData);
            }
            return null; // Не возвращаем метаданные в UI
          },
          onFinish: async ({ messages, responseMessage }) => {
            // Сохраняем новые сообщения ассистента
            const newMessages = messages.filter(
              (m: any) => m.role === 'assistant',
            );
            if (newMessages.length > 0) {
              await saveMessages({
                messages: newMessages.map((m: any) => {
                  const legacyMessage = convertV5MessageToV4(m);
                  const attachments = Array.isArray(m.attachments)
                    ? m.attachments
                    : Array.isArray((legacyMessage as any).attachments)
                      ? (legacyMessage as any).attachments
                      : [];

                  return {
                    id: legacyMessage.id,
                    chatId: '', // нужен реальный chatId
                    role: legacyMessage.role,
                    parts: legacyMessage.parts,
                    createdAt: new Date(),
                    attachments,
                  };
                }),
              });
            }

            await onFinish(responseMessage);
          },
        });
        if (!response.body) {
          throw new Error('Response body is missing');
        }
        return response.body;
      }),
    );
  }
  // Fallback: обычный стриминг без resumable streams
  return result.toUIMessageStreamResponse({
    originalMessages: uiMessages,
    generateMessageId: generateUUID,
    messageMetadata: ({ part }) => {
      if (part.type === 'finish') {
        const finalModelData = {
          usage: part.totalUsage,
          text: part.text,
          reasoning: part.reasoning,
          sources: part.sources || [],
          files: part.files || [],
          toolCalls: part.toolCalls || [],
          toolResults: part.toolResults || [],
          finishReason: part.finishReason,
          response: part.response,
          warnings: part.warnings || [],
          providerMetadata: part.providerMetadata || {},
          modelId: getLanguageModelId('chat-model'),
          resolvedModelId: getLanguageModelId('chat-model'),
        };

        onModelData(finalModelData);
      }
      return null; // Не возвращаем метаданные в UI
    },
    onFinish: async ({ messages, responseMessage }) => {
      // Сохраняем новые сообщения ассистента
      const newMessages = messages.filter((m: any) => m.role === 'assistant');
      if (newMessages.length > 0) {
        await saveMessages({
          messages: newMessages.map((m: any) => {
            const legacyMessage = convertV5MessageToV4(m);
            const attachments = Array.isArray(m.attachments)
              ? m.attachments
              : Array.isArray((legacyMessage as any).attachments)
                ? (legacyMessage as any).attachments
                : [];

            return {
              id: legacyMessage.id,
              chatId: '', // нужен реальный chatId
              role: legacyMessage.role,
              parts: legacyMessage.parts,
              createdAt: new Date(),
              attachments,
            };
          }),
        });
      }

      await onFinish(responseMessage);
    },
  });
}
