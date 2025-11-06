import { streamText, convertToModelMessages, stepCountIs } from 'ai';
import { getCachedMCPClient } from '@/lib/mcp/client-cache';

import { convertV5MessageToV4 } from '@/lib/convert-messages';
import type { UIMessage } from '@/lib/types/messages';
import { auth, type UserType } from '@/app/(auth)/auth';
import { safeLog } from '@/lib/utils/safe-logger';
import { buildSystemPrompt, type PromptContext } from '@/lib/ai/prompts';
import {
  createStreamId,
  deleteChatById,
  killChatById,
  getChatById,
  getMessageCountByUserId,
  getMessagesByChatId,
  getStreamIdsByChatId,
  getUserById,
  saveChat,
  saveMessages,
  saveMessageAnalytics,
  getUserMcpModules,
} from '@/lib/db/queries';
import { generateUUID } from '@/lib/utils';
import { generateTitleFromUserMessage } from '../../actions';
import { createDocument } from '@/lib/ai/tools/create-document';
import { updateDocument } from '@/lib/ai/tools/update-document';
import { requestSuggestions } from '@/lib/ai/tools/request-suggestions';
import { getWeather } from '@/lib/ai/tools/get-weather';
import { createSuperArtifact } from '@/lib/ai/tools/create-super-artifact-simple';
// import { parseUrl } from '@/lib/ai/tools/parse-url';
import { isProductionEnvironment } from '@/lib/constants';
// import { mcpDeepresearch } from '@/lib/ai/tools/mcp-deepresearch';
import {
  addToMemory,
  addToAvroraMemory,
  searchMemory,
  searchAvroraMemory,
} from '@/lib/ai/tools/avrora-memory';
import { updateSuggestionsTool } from '@/lib/ai/tools/update-suggestions-tool';
import { generateInterestsFromMemory } from '@/lib/ai/tools/generate-interests-from-memory';
// import { exploreCodebaseTool } from '@/lib/ai/tools/explore-codebase';
import { switchModelTool } from '@/lib/ai/tools/switch-model';

// import { manageContentTool } from '@/lib/ai/tools/manage-content';
import { adminRequestTool, isAdmin } from '@/lib/ai/tools/admin-request';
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
import { user } from '@/lib/db/schema';
import { db } from '@/lib/db/queries';
import type { Session } from 'next-auth';

export const maxDuration = 60;

let globalStreamContext: ResumableStreamContext | null = null;

// Telegram-специфика вынесена в app/(chat)/api/telegram

async function getSessionFromRequest(
  request: Request,
): Promise<Session | null> {
  // Проверяем API KEY из заголовка
  const apiKey = request.headers.get('x-api-key');
  if (apiKey && apiKey === 'YOUR_API_KEY') {
    // Возвращаем фиктивную сессию для API KEY
    return {
      user: {
        id: '207997d7-836b-4691-960a-e13b8fed5eb6',
        type: 'premium' as UserType,
        email: 'adiom@avrora.click',
        name: 'API User',
      },
    } as Session;
  }

  // Fallback на NextAuth
  return await auth();
}

function getStreamContext() {
  if (globalStreamContext) {
    return globalStreamContext;
  }
  try {
    globalStreamContext = createResumableStreamContext({ waitUntil: after });
  } catch (error) {
    const err = error as { message?: string; code?: string; stack?: string };
    const msg = err.message || '';
    const isConfigMissing = msg.includes('REDIS_URL');
    const isConnRefused =
      err.code === 'ECONNREFUSED' || msg.includes('ECONNREFUSED');
    if (!(isConfigMissing || isConnRefused)) {
      console.error('❌ Error creating resumable stream context:', error);
      console.error('❌ Error details:', {
        message: err.message,
        code: err.code,
        stack: err.stack,
      });
    }
    globalStreamContext = null;
  }
  return globalStreamContext;
}

export async function POST(request: Request) {
  const _startTime = Date.now();

  // Отключаем избыточное логирование для предотвращения EPIPE ошибок
  const enableDetailedLogs = false;
  let requestBody: PostRequestBody;

  try {
    const body = await request.text();

    if (!body.trim()) {
      throw new Error('Empty request body');
    }
    const json = JSON.parse(body);

    if (enableDetailedLogs) {
      safeLog.log('📥 Received request body:', json);
    }
    try {
      // Пробуем стандартную схему
      requestBody = postRequestBodySchema.parse(json);
    } catch (e) {
      // Fallback: поддержка формы v5 из useChat (id, messages[], trigger)
      if (enableDetailedLogs) {
        safeLog.log('ℹ️ Falling back to v5 body adapter');
      }
      const id =
        typeof json?.id === 'string' &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          json.id,
        )
          ? json.id
          : generateUUID();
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
            ? lastUser.parts.filter(
                (p: unknown): p is { type: 'text'; text: string } =>
                  typeof p === 'object' &&
                  p !== null &&
                  (p as any).type === 'text',
              )
            : [{ type: 'text', text: String(lastUser.text ?? '') }],
        },
        selectedChatModel: json?.selectedChatModel || 'chat-model',
        selectedVisibilityType:
          json?.selectedVisibilityType === 'public' ||
          json?.selectedVisibilityType === 'private'
            ? json.selectedVisibilityType
            : 'private',
      } satisfies Record<string, unknown>;

      requestBody = postRequestBodySchema.parse(adapted);
    }
  } catch (error) {
    console.error('❌ Invalid request body:', error);
    return new Response('Invalid request body', { status: 400 });
  }

  try {
    const { id, message, selectedChatModel, selectedVisibilityType } =
      requestBody;
    if (enableDetailedLogs) {
      safeLog.log('🤖 Processing request:', {
        id,
        selectedChatModel,
        selectedVisibilityType,
      });
    }

    const session = await getSessionFromRequest(request);
    if (enableDetailedLogs) {
      safeLog.log('👤 Session:', session?.user?.id);
    }

    // Логируем тип аутентификации
    const apiKey = request.headers.get('x-api-key');
    if (enableDetailedLogs) {
      if (apiKey) {
        safeLog.log('🔑 API Key authentication used');
      } else {
        safeLog.log('🔐 NextAuth session authentication used');
      }
    }

    // Запросы телеграм-бота перенесены в /api/telegram
    const _isBotRequest = false;

    if (!session?.user) {
      console.error('❌ Unauthorized: No user session or API key');
      return new Response('Unauthorized: No user session or API key found', {
        status: 401,
      });
    }

    const userType: UserType = session.user.type;
    if (enableDetailedLogs) {
      safeLog.log('👤 User type:', userType);
    }

    // Parallelize independent DB calls for lower latency
    const [messageCount, chat, previousMessages, userData] = await Promise.all([
      getMessageCountByUserId({ id: session.user.id, differenceInHours: 24 }),
      getChatById({ id }),
      getMessagesByChatId({ id }),
      getUserById(session.user.id),
    ]);
    const areaContext = null; // DISABLED: Area removed
    if (enableDetailedLogs) {
      safeLog.log('📊 Message count:', messageCount);
    }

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

    if (enableDetailedLogs) {
      safeLog.log('💬 Chat:', chat?.id);
      safeLog.log('💬 Chat userId:', chat?.userId);
      safeLog.log('💬 Session userId:', session.user.id);
    }

    // Ensure user exists in database
    if (!userData) {
      if (enableDetailedLogs) {
        safeLog.log('⚠️ User not found in database, creating...');
      }
      await db
        .insert(user)
        .values({
          id: session.user.id,
          email: session.user.email || `user-${session.user.id}@unknown`,
        })
        .onConflictDoNothing();
      if (enableDetailedLogs) {
        safeLog.log('✅ User created:', session.user.id);
      }
    }

    if (!chat) {
      if (enableDetailedLogs) {
        safeLog.log('📝 Creating new chat');
      }
      const title = await generateTitleFromUserMessage({
        message: message,
      });

      await saveChat({
        id,
        userId: session.user.id,
        title,
        visibility: selectedVisibilityType,
      });
    } else if (chat.userId !== session.user.id) {
      console.error('❌ Forbidden: User does not own chat', {
        chatUserId: chat.userId,
        sessionUserId: session.user.id,
      });
      return new Response('Forbidden', { status: 403 });
    }

    if (enableDetailedLogs) {
      safeLog.log('💬 Previous messages count:', previousMessages.length);
    }

    // Очищаем незавершенные tool calls из истории (от предыдущих ошибок)
    const cleanedPreviousMessages = previousMessages.map((msg) => {
      if (msg.role === 'assistant' && Array.isArray(msg.parts)) {
        if (enableDetailedLogs) {
          safeLog.log(
            '🔍 DEBUG assistant message parts:',
            JSON.stringify(msg.parts, null, 2),
          );
        }

        // Собираем toolCallId всех завершенных tool-result/tool-{toolName}
        const completedToolCallIds = new Set(
          msg.parts
            .filter(
              (part: any) =>
                part.type === 'tool-result' ||
                (typeof part.type === 'string' &&
                  part.type.startsWith('tool-') &&
                  part.state === 'output-available'),
            )
            .map((part: any) => part.toolCallId)
            .filter(Boolean),
        );

        // Also include legacy tool-result parts in completed set
        msg.parts
          .filter(
            (part: any) =>
              part.type === 'tool-result' ||
              (part.type === 'tool' &&
                part.toolCallId &&
                part.toolName &&
                part.result !== undefined),
          )
          .forEach((part: any) => {
            completedToolCallIds.add(part.toolCallId);
          });

        // Фильтруем части сообщения
        const cleanedParts = msg.parts.filter((part: any) => {
          // Оставляем текстовые части
          if (typeof part === 'string') {
            return true;
          }

          // Handle legacy tool-call format
          if (part.type === 'tool-call') {
            const toolCallId = part.toolCallId;
            const hasResult = completedToolCallIds.has(toolCallId);

            if (!hasResult) {
              return false;
            }
            return true; // Keep if it has a result
          }

          // Handle legacy tool-result format
          if (part.type === 'tool-result' || part.type === 'tool') {
            return true; // Keep results as they are
          }

          // Check tool-{toolName} with state: "input-available" (незавершенный)
          if (
            typeof part.type === 'string' &&
            part.type.startsWith('tool-') &&
            part.state === 'input-available'
          ) {
            const toolCallId = part.toolCallId;
            const hasResult = completedToolCallIds.has(toolCallId);
            const _toolName = part.type.replace('tool-', '');

            if (!hasResult) {
              return false;
            }
          }

          // Include any other valid part types
          if (
            part.type === 'reasoning' ||
            part.type === 'file' ||
            part.type === 'text'
          ) {
            return true;
          }

          // For any other parts starting with 'tool-', validate they have required fields
          if (typeof part.type === 'string' && part.type.startsWith('tool-')) {
            if (!part.toolCallId) {
              return false;
            }
            return true;
          }

          return true;
        });

        // Приводим строки к v5 parts
        const mappedParts = cleanedParts.map((part: any) => {
          if (typeof part === 'string') {
            return { type: 'text', text: part };
          }

          // Convert legacy tool-call parts
          if (part.type === 'tool-call') {
            const toolName = part.toolName || 'unknown';
            return {
              type: `tool-${toolName}` as const,
              toolCallId: part.toolCallId || generateUUID(),
              args: part.args || part.input || {},
              state: 'input-available' as const,
            };
          }

          // Convert legacy tool-result parts
          if (part.type === 'tool-result') {
            return {
              type: 'tool-result' as const,
              toolCallId: part.toolCallId || generateUUID(),
              toolName: part.toolName || 'unknown',
              state: 'output-available' as const,
              output: part.output || part.result || {},
            };
          }

          // Convert legacy 'tool' parts (this is the format from the error)
          if (part.type === 'tool') {
            return {
              type: 'tool-result' as const,
              toolCallId: part.toolCallId || generateUUID(),
              toolName: part.toolName || 'unknown',
              state: 'output-available' as const,
              output: part.result || part.output || {},
            };
          }

          // For AI SDK v5 compatible parts, validate they have required fields
          if (typeof part.type === 'string' && part.type.startsWith('tool-')) {
            if (!part.toolCallId) {
              part.toolCallId = generateUUID(); // Generate if missing
            }
            return part;
          }

          // Handle other known types
          if (part.type === 'reasoning') {
            return {
              type: 'reasoning' as const,
              text: part.text || part.reasoning || part.reasoningText || '',
            };
          }

          if (part.type === 'file') {
            return {
              type: 'file' as const,
              url: part.url || part.file?.url || '',
              mediaType: part.mediaType || part.file?.mediaType || 'text/plain',
            };
          }

          // If it's not a recognized type, return as is
          return part;
        });

        return {
          ...msg,
          parts: mappedParts,
        };
      }
      if (msg.role === 'tool') {
        // Special handling for 'tool' role messages which come from tool results
        // Convert to tool-result format
        const convertedParts = msg.parts.map((part: any) => {
          if (part.type === 'tool' || part.type === 'tool-result') {
            return {
              type: 'tool-result' as const,
              toolCallId: part.toolCallId || generateUUID(),
              toolName: part.toolName || 'unknown',
              state: 'output-available' as const,
              output: part.result || part.output || {},
            };
          }
          return part;
        });

        return {
          ...msg,
          parts: convertedParts,
        };
      }
      return msg;
    });

    // Создаем правильный формат сообщений для AI SDK v5
    const uiMessages: UIMessage[] = [
      ...cleanedPreviousMessages.map((msg) => ({
        id: msg.id,
        role: msg.role as 'user' | 'assistant' | 'system',
        parts: msg.parts.map((part) => {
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
        }),
        createdAt: msg.createdAt,
      })),
      {
        id: message.id,
        role: 'user' as const,
        parts: message.parts.map((part) => {
          if (part.type === 'text') {
            return { type: 'text' as const, text: part.text };
          }
          if (part.type === 'file') {
            return {
              type: 'file' as const,
              url: part.url || '',
              mediaType: part.mediaType || 'text/plain',
            };
          }
          return part;
        }),
        createdAt: message.createdAt,
      },
    ];

    // Включаем инструменты по умолчанию; поведение регулируется инструкциями (prompts)

    const { longitude, latitude, city, country } = geolocation(request);

    const requestHints: PromptContext['requestHints'] = {
      longitude,
      latitude,
      city,
      country,
    };

    const features = {
      artifacts: true,
      memory: true,
      parseUrl: false,
      weather: true,
    };

    try {
      await saveMessages({
        messages: [
          {
            id: message.id,
            chatId: id,
            role: 'user',
            parts: message.parts,
            createdAt: new Date(),
            attachments: message.attachments || [],
          },
        ],
      });
    } catch (error) {
      console.error('❌ Failed to save user message:', {
        messageId: message.id,
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
      });
      throw error; // Re-throw to maintain existing error handling
    }

    const streamId = generateUUID();
    await createStreamId({ streamId, chatId: id });

    const _saved = false;
    const streamStartTime = Date.now();
    let firstTokenTime: number | null = null;
    const streamingLatency: number[] = [];
    let finalMergedUsage: any | undefined;
    let finalModelData: any | undefined;

    // Строим system prompt один раз
    const systemPrompt = buildSystemPrompt({
      type: 'web',
      selectedChatModel,
      requestHints,
      userName: userData?.name || undefined,
      areaContext,
      features,
    });

    // Подготовка инструментов для AI модели
    // ================== DYNAMIC MCP TOOLS LOADING ==================
    const userModules = await getUserMcpModules({
      userId: session.user.id,
    }).catch(() => [] as any[]);
    const dynamicMcpTools: Record<string, any> = {};

    const _mcpLoadStartedAt = Date.now();

    const _short = (arr: string[], max = 10) =>
      arr.length > max
        ? [...arr.slice(0, max), `...+${arr.length - max}`]
        : arr;
    const logModuleSummary = () => {
      console.log('[MODEL] Selected model:', {
        modelId: selectedChatModel,
        resolvedModelId: getLanguageModelId(selectedChatModel),
      });
      console.log('[TOOLS] MCP tools:', _short(_mcpToolsList));
      console.log('[TOOLS] All Tools:', _short(_allToolsList));
      console.log('[TOOLS] Total MCP tools:', _mcpToolsList.length);
      console.log('[TOOLS] Total all tools:', _allToolsList.length);
    };


    for (const mod of userModules) {
      const moduleStart = Date.now();
      if (!mod.enabled) {
        continue;
      }
      if (mod.status !== 'ready') {
        continue;
      }

      try {
        if (!mod.config?.endpoint) {
          console.warn('[MCP][SKIP] invalid-config', { name: mod.name });
          continue;
        }

        const toolsStart = Date.now();
        const { client, tools } = await getCachedMCPClient(mod);
        const toolKeys = Object.keys(tools || {});
        const _toolLoadMs = Date.now() - toolsStart;

        // Добавляем префикс к именам tools для избежания конфликтов
        const modulePrefix = `mcp_${mod.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}_`;
        const prefixedTools: Record<string, any> = {};
        for (const [toolName, toolDef] of Object.entries(tools || {})) {
          const prefixedName = `${modulePrefix}${toolName}`;

          // Нормализуем inputSchema: добавляем type: 'object' если отсутствует
          if (toolDef && typeof toolDef === 'object') {
            const normalizedDef = { ...toolDef };
            if (
              normalizedDef.parameters &&
              typeof normalizedDef.parameters === 'object'
            ) {
              // Если parameters не имеет type: 'object', добавляем
              if (!normalizedDef.parameters.type) {
                normalizedDef.parameters = {
                  type: 'object',
                  ...normalizedDef.parameters,
                };
              }
            }
            prefixedTools[prefixedName] = normalizedDef;
          } else {
            prefixedTools[prefixedName] = toolDef;
          }
        }

        Object.assign(dynamicMcpTools, prefixedTools);

        if (toolKeys.length === 0) {
          console.warn('[MCP][WARN] empty-tool-set', { module: mod.name });
        }
      } catch (error: any) {
        console.error('[MCP][ERROR] module-init-failed', {
          module: mod.name,
          message: error?.message,
          stack: error?.stack?.slice?.(0, 500),
          durationMs: Date.now() - moduleStart,
        });
      }
    }
    // ==============================================================

    // Check if user is admin
    const userIsAdmin = isAdmin(session.user.email);

    const toolsConfig = {
      switchModel: switchModelTool,

      getWeather,
      //parseUrl: parseUrl({ session }),
      //mcpDeepresearch,
      addToMemory: addToMemory({ userId: session.user.id }),
      addToAvroraMemory: addToAvroraMemory(),
      searchMemory: searchMemory({ userId: session.user.id }),
      searchAvroraMemory: searchAvroraMemory(),

      // SuperArtifact tool (новая система артефактов)
      createSuperArtifact: createSuperArtifact({
        session,
        defaultBrief: buildArtifactBrief(
          uiMessages
            .slice(-8)
            .map((m) => ({ role: m.role, parts: m.parts ?? [] })),
        ),
      }),

      // Старые артефакты (будут удалены после миграции)
      createDocument: createDocument({
        session,
        defaultBrief: buildArtifactBrief(
          uiMessages
            .slice(-8)
            .map((m) => ({ role: m.role, parts: m.parts ?? [] })),
        ),
      }),
      updateDocument: updateDocument({ session }),
      requestSuggestions: requestSuggestions({ session }),

      updateSuggestions: updateSuggestionsTool,
      generateInterestsFromMemory,
      //exploreCodebase: exploreCodebaseTool,
      //manageContent: manageContentTool,
      // Admin-only tools
      ...(userIsAdmin ? { adminRequest: adminRequestTool } : {}),
      // Распаковываем динамические MCP инструменты
      ...dynamicMcpTools,
    };

    const _mcpToolsList = Object.keys(dynamicMcpTools);
    const _allToolsList = Object.keys(toolsConfig);
    logModuleSummary();

    // Определяем, является ли модель reasoning-моделью
    const isReasoningModel = selectedChatModel.includes('reasoning') ||
                            selectedChatModel.includes('gpt-5');

    const result = streamText({
      model: myProvider.languageModel(selectedChatModel),
      system: systemPrompt,
      messages: convertToModelMessages(uiMessages as any),
      // Temperature не поддерживается для reasoning моделей
      ...(isReasoningModel ? {} : { temperature: 0.7 }),
      // Multi-step calls: модель может вызывать tools и потом суммировать результат
      stopWhen: stepCountIs(5), // Максимум 5 шагов (tool calls + responses)
      onChunk: () => {
        const now = Date.now();
        if (!firstTokenTime) {
          firstTokenTime = now;
        }
        streamingLatency.push(now - streamStartTime);
      },
      tools: toolsConfig,
      experimental_telemetry: {
        isEnabled: isProductionEnvironment,
        functionId: 'stream-text',
      },
    });

    // Используем новый метод toUIMessageStreamResponse для поддержки reasoning
    const streamContext = getStreamContext();
    if (streamContext) {
      return new Response(
        await streamContext.resumableStream(streamId, () => {
          const response = result.toUIMessageStreamResponse({
            originalMessages: uiMessages,
            generateMessageId: generateUUID,
            messageMetadata: ({ part }) => {
              // Собираем данные модели при завершении
              if (part.type === 'finish') {
                finalMergedUsage = part.totalUsage;
                finalModelData = {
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
                  modelId: selectedChatModel,
                  resolvedModelId: getLanguageModelId(selectedChatModel),
                };
              }
              return null; // Не возвращаем метаданные в UI
            },
            onFinish: async ({ messages, responseMessage }) => {
              try {
                // Сохраняем только новые сообщения (исключаем уже сохраненное сообщение пользователя)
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
                        chatId: id,
                        role: legacyMessage.role,
                        parts: legacyMessage.parts,
                        createdAt: new Date(),
                        attachments,
                      };
                    }),
                  });
                }

                // Сохраняем аналитику для последнего сообщения ассистента
                if (
                  responseMessage?.id &&
                  responseMessage.role === 'assistant'
                ) {
                  const streamEndTime = Date.now();
                  const modelData = finalModelData || {};
                  const usage = modelData.usage || finalMergedUsage || {};

                  const totalTokens = Number(usage.totalTokens ?? 0);
                  const promptTokens = Number(
                    usage.promptTokens ?? usage.inputTokens ?? 0,
                  );
                  const completionTokens = Number(
                    usage.completionTokens ?? usage.outputTokens ?? 0,
                  );
                  const reasoningTokens = Number(usage.reasoningTokens ?? 0);
                  const cachedInputTokens = Number(
                    usage.cachedInputTokens ?? 0,
                  );

                  // Обрабатываем tool calls
                  const processedToolCalls = (modelData.toolCalls || []).map(
                    (tc: any) => ({
                      toolName: tc.toolName,
                      toolCallId: tc.toolCallId,
                      input: tc.input,
                      timestamp: new Date(),
                    }),
                  );

                  // Обрабатываем reasoning steps
                  const reasoningSteps = modelData.reasoning
                    ? [
                        {
                          type: 'reasoning',
                          text: modelData.reasoning,
                          timestamp: new Date(),
                        },
                      ]
                    : [];

                  // Обрабатываем sources
                  const processedSources = (modelData.sources || []).map(
                    (source: any) => ({
                      sourceType: source.sourceType || 'url',
                      id: source.id,
                      url: source.url,
                      title: source.title,
                      timestamp: new Date(),
                    }),
                  );

                  await saveMessageAnalytics({
                    messageId: responseMessage.id,
                    analytics: {
                      modelId: selectedChatModel,
                      resolvedModelId: getLanguageModelId(selectedChatModel),
                      usage: {
                        promptTokens,
                        completionTokens,
                        totalTokens,
                        reasoningTokens,
                        cachedInputTokens,
                      },
                      contextWindow: {
                        maxOutputTokens: 128000,
                        usedTokens: totalTokens,
                        utilizationPercent: Math.round(
                          (totalTokens / 128000) * 100,
                        ),
                      },
                      timing: {
                        total: Math.round(streamEndTime - streamStartTime),
                        firstToken: firstTokenTime
                          ? Math.round(firstTokenTime - streamStartTime)
                          : 0,
                        chunks: streamingLatency,
                      },
                      toolCalls: processedToolCalls,
                      reasoningSteps: reasoningSteps,
                      finishReason: modelData.finishReason || 'stop',
                      systemPrompt: systemPrompt,
                      params: {
                        temperature: 0,
                        maxOutputTokens: undefined,
                      },
                      // Дополнительные данные
                      textLength: modelData.text?.length || 0,
                      reasoningLength: modelData.reasoning?.length || 0,
                      sourcesCount: processedSources.length,
                      filesCount: modelData.files?.length || 0,
                      toolCallsCount: processedToolCalls.length,
                      toolResultsCount: modelData.toolResults?.length || 0,
                      warningsCount: modelData.warnings?.length || 0,
                      sources: processedSources,
                      files: modelData.files || [],
                      warnings: modelData.warnings || [],
                      providerMetadata: modelData.providerMetadata || {},
                      response: modelData.response || {},
                    },
                  });
                }
              } catch (err) {
                console.error('❌ Failed to save messages:', err);
              }
            },
          });
          if (!response.body) {
            throw new Error('Response body is missing');
          }
          return response.body;
        }),
      );
    }
    return result.toUIMessageStreamResponse({
      originalMessages: uiMessages,
      generateMessageId: generateUUID,
      messageMetadata: ({ part }) => {
        // Собираем данные модели при завершении
        if (part.type === 'finish') {
          finalMergedUsage = part.totalUsage;
          finalModelData = {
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
            modelId: selectedChatModel,
            resolvedModelId: getLanguageModelId(selectedChatModel),
          };
        }
        return null; // Не возвращаем метаданные в UI
      },
      onFinish: async ({ messages, responseMessage }) => {
        try {
          // Сохраняем только новые сообщения (исключаем уже сохраненное сообщение пользователя)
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
                  chatId: id,
                  role: legacyMessage.role,
                  parts: legacyMessage.parts,
                  createdAt: new Date(),
                  attachments,
                };
              }),
            });
          }

          // Сохраняем аналитику для последнего сообщения ассистента
          if (responseMessage?.id && responseMessage.role === 'assistant') {
            const streamEndTime = Date.now();
            const modelData = finalModelData || {};
            const usage = modelData.usage || finalMergedUsage || {};

            const totalTokens = Number(usage.totalTokens ?? 0);
            const promptTokens = Number(
              usage.promptTokens ?? usage.inputTokens ?? 0,
            );
            const completionTokens = Number(
              usage.completionTokens ?? usage.outputTokens ?? 0,
            );
            const reasoningTokens = Number(usage.reasoningTokens ?? 0);
            const cachedInputTokens = Number(usage.cachedInputTokens ?? 0);

            // Обрабатываем tool calls
            const processedToolCalls = (modelData.toolCalls || []).map(
              (tc: any) => ({
                toolName: tc.toolName,
                toolCallId: tc.toolCallId,
                input: tc.input,
                timestamp: new Date(),
              }),
            );

            // Обрабатываем reasoning steps
            const reasoningSteps = modelData.reasoning
              ? [
                  {
                    type: 'reasoning',
                    text: modelData.reasoning,
                    timestamp: new Date(),
                  },
                ]
              : [];

            // Обрабатываем sources
            const processedSources = (modelData.sources || []).map(
              (source: any) => ({
                sourceType: source.sourceType || 'url',
                id: source.id,
                url: source.url,
                title: source.title,
                timestamp: new Date(),
              }),
            );

            await saveMessageAnalytics({
              messageId: responseMessage.id,
              analytics: {
                modelId: selectedChatModel,
                resolvedModelId: getLanguageModelId(selectedChatModel),
                usage: {
                  promptTokens,
                  completionTokens,
                  totalTokens,
                  reasoningTokens,
                  cachedInputTokens,
                },
                contextWindow: {
                  maxOutputTokens: 128000,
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
                toolCalls: processedToolCalls,
                reasoningSteps: reasoningSteps,
                finishReason: modelData.finishReason || 'stop',
                systemPrompt: systemPrompt,
                params: {
                  temperature: 0,
                  maxOutputTokens: undefined,
                },
                // Дополнительные данные
                textLength: modelData.text?.length || 0,
                reasoningLength: modelData.reasoning?.length || 0,
                sourcesCount: processedSources.length,
                filesCount: modelData.files?.length || 0,
                toolCallsCount: processedToolCalls.length,
                toolResultsCount: modelData.toolResults?.length || 0,
                warningsCount: modelData.warnings?.length || 0,
                sources: processedSources,
                files: modelData.files || [],
                warnings: modelData.warnings || [],
                providerMetadata: modelData.providerMetadata || {},
                response: modelData.response || {},
              },
            });
          }
        } catch (err) {
          console.error('❌ Failed to save messages:', err);
        }
      },
    });
  } catch (error) {
    console.error('❌ Unhandled error:', error);
    return new Response('An error occurred while processing your request!', {
      status: 500,
    });
  }
}

export async function GET(request: Request) {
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

    const session = await getSessionFromRequest(request);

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
  const kill = searchParams.get('kill') === 'true';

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
