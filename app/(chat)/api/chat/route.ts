import { streamText, convertToModelMessages, stepCountIs, tool } from 'ai';
import { experimental_createMCPClient as createMCPClient } from '@ai-sdk/mcp';
import { Experimental_StdioMCPTransport } from '@ai-sdk/mcp/mcp-stdio';

import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';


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
  getRoomContext,
  saveMessageAnalytics,
  getUserMcpModules,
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
  searchAvroraMemory,
} from '@/lib/ai/tools/avrora-memory';
import { updateSuggestionsTool } from '@/lib/ai/tools/update-suggestions-tool';
import { generateInterestsFromMemory } from '@/lib/ai/tools/generate-interests-from-memory';
import { getLanguageModelId, myProvider } from '@/lib/ai/providers';
import { buildArtifactBrief } from '@/lib/ai/brief';
import { entitlementsByUserType } from '@/lib/ai/entitlements';
import { postRequestBodySchema, type PostRequestBody } from './schema';
import { z } from 'zod/v3';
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
      } else if (
        error.code === 'ECONNREFUSED' ||
        error.message.includes('ECONNREFUSED')
      ) {
        console.log(
          '⚠️ Redis connection refused, falling back to regular streaming',
        );
      } else {
        console.error('❌ Error creating resumable stream context:', error);
        console.error('❌ Error details:', {
          message: error.message,
          code: error.code,
          stack: error.stack,
        });
      }
      globalStreamContext = null;
    }
  }

  return globalStreamContext;
}

export async function POST(request: Request) {
  const startTime = Date.now();
  console.log('🔥 [API] /api/chat POST request received at:', new Date().toISOString());

  // Отключаем избыточное логирование для предотвращения EPIPE ошибок
  const enableDetailedLogs = false;
  let requestBody: PostRequestBody;

  try {
    const body = await request.text();
    console.log('📨 [API] Body length:', body.length);

    if (!body.trim()) {
      throw new Error('Empty request body');
    }
    const json = JSON.parse(body);
    console.log('📦 [API] Parsed JSON keys:', Object.keys(json));
    console.log('📝 [API] User message text:', `${json.message?.parts?.[0]?.text?.substring(0, 100)}...`);

    if (enableDetailedLogs) safeLog.log('📥 Received request body:', json);
    try {
      // Пробуем стандартную схему
      requestBody = postRequestBodySchema.parse(json);
    } catch (e) {
      // Fallback: поддержка формы v5 из useChat (id, messages[], trigger)
      if (enableDetailedLogs) safeLog.log('ℹ️ Falling back to v5 body adapter');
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
            ? lastUser.parts.filter((p: any) => p?.type === 'text')
            : [{ type: 'text', text: String(lastUser.text ?? '') }],
        },
        selectedChatModel: json?.selectedChatModel || 'chat-model',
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
    if (enableDetailedLogs) {
      safeLog.log('🤖 Processing request:', {
        id,
        selectedChatModel,
        selectedVisibilityType,
      });
    }

    const session = await getSessionFromRequest(request);
    if (enableDetailedLogs) safeLog.log('👤 Session:', session?.user?.id);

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
    const isBotRequest = false;

    if (!session?.user) {
      console.error('❌ Unauthorized: No user session or API key');
      return new Response('Unauthorized: No user session or API key found', {
        status: 401,
      });
    }

    const userType: UserType = session.user.type;
    if (enableDetailedLogs) safeLog.log('👤 User type:', userType);

    // Parallelize independent DB calls for lower latency
    const [messageCount, chat, previousMessages, userData, roomContext] =
      await Promise.all([
        getMessageCountByUserId({ id: session.user.id, differenceInHours: 24 }),
        getChatById({ id }),
        getMessagesByChatId({ id }),
        getUserById(session.user.id),
        roomId ? getRoomContext({ roomId, userId: session.user.id }) : null,
      ]);
    if (enableDetailedLogs) safeLog.log('📊 Message count:', messageCount);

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
      if (enableDetailedLogs) safeLog.log('⚠️ User not found in database, creating...');
      await db.insert(user).values({
        id: session.user.id,
        email: session.user.email || `user-${session.user.id}@unknown`,
      }).onConflictDoNothing();
      if (enableDetailedLogs) safeLog.log('✅ User created:', session.user.id);
    }

    if (!chat) {
      if (enableDetailedLogs) safeLog.log('📝 Creating new chat');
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

    if (enableDetailedLogs) safeLog.log('💬 Previous messages count:', previousMessages.length);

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

        console.log(
          '✅ Completed tool call IDs:',
          Array.from(completedToolCallIds),
        );

        // Фильтруем части сообщения
        const cleanedParts = msg.parts.filter((part: any) => {
          // Оставляем текстовые части
          if (typeof part === 'string') return true;

          // Handle legacy tool-call format
          if (part.type === 'tool-call') {
            const toolCallId = part.toolCallId;
            const hasResult = completedToolCallIds.has(toolCallId);

            console.log(
              '🔍 Checking legacy tool-call:',
              part.toolName,
              'toolCallId:',
              toolCallId,
              'hasResult:',
              hasResult,
            );

            if (!hasResult) {
              console.log(
                '🧹 Removing incomplete legacy tool-call:',
                part.toolName,
                toolCallId,
              );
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
            const toolName = part.type.replace('tool-', '');

            console.log(
              '🔍 Checking tool-{toolName}:',
              toolName,
              'toolCallId:',
              toolCallId,
              'hasResult:',
              hasResult,
            );

            if (!hasResult) {
              console.log(
                '🧹 Removing incomplete tool-{toolName}:',
                toolName,
                toolCallId,
              );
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
              console.log(
                '🧹 Removing tool part without toolCallId:',
                part.type,
              );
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
      } else if (msg.role === 'tool') {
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
    console.log('📍 Location:', { longitude, latitude, city, country });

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

    // Save user message to database
    console.log('🔄 Attempting to save user message:', {
      messageId: message.id,
      chatId: id,
      partsCount: message.parts?.length || 0,
      attachmentsCount: message.attachments?.length || 0,
      timestamp: new Date().toISOString(),
    });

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
      console.log('✅ Successfully saved user message:', message.id);
    } catch (error) {
      console.error('❌ Failed to save user message:', {
        messageId: message.id,
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
      });
      throw error; // Re-throw to maintain existing error handling
    }

    const streamId = generateUUID();
    console.log('🔄 Stream ID:', streamId);
    await createStreamId({ streamId, chatId: id });

    const saved = false;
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
      roomContext,
      features,
    });

    console.log('🎯 AI SDK streamText initiated');
    console.log('🤖 Model:', selectedChatModel);
    console.log('💬 Messages count:', uiMessages.length);
    console.log('📝 Last user message:', `${uiMessages[uiMessages.length - 1]?.parts?.[0]?.text?.substring(0, 100)}...`);

    // Подготовка инструментов для AI модели
    // ================== DYNAMIC MCP TOOLS LOADING ==================
    const userModules = await getUserMcpModules({ userId: session.user.id }).catch(() => [] as any[]);
    const dynamicMcpTools: Record<string, any> = {};
    const mcpClients: Array<{ client: any; moduleId: string; name: string }> = [];

    const mcpLoadStartedAt = Date.now();

    const short = (arr: string[], max = 10) => arr.length > max ? [...arr.slice(0, max), `...+${arr.length - max}`] : arr;
    const logModuleSummary = () => {
      console.log('[MCP][SUMMARY] loadedToolsTotal=', Object.keys(dynamicMcpTools).length, 'moduleCount=', userModules.length);
      console.log('[MCP][SUMMARY] toolKeys=', short(Object.keys(dynamicMcpTools)));
    };

    console.log('[MCP][INIT] Start dynamic MCP loading', {
      userId: session.user.id,
      moduleCount: userModules.length,
      modules: userModules.map(m => ({
        id: m.id,
        name: m.name,
        enabled: m.enabled,
        status: m.status,
        transport: m.transport,
        endpoint: m.config?.endpoint,
      })),
    });

    for (const mod of userModules) {
      const moduleStart = Date.now();
      if (!mod.enabled) {
        console.log('[MCP][SKIP] disabled', mod.name);
        continue;
      }
      if (mod.status !== 'ready') {
        console.log('[MCP][SKIP] not-ready', { name: mod.name, status: mod.status });
        continue;
      }

      try {
        console.log('[MCP][CONNECT] creating httpClient', { name: mod.name, transport: mod.transport, endpoint: mod.config?.endpoint });


 // Initialize an MCP client to connect to a `stdio` MCP server (local only):
    const transport = new Experimental_StdioMCPTransport({
      command: 'node',
      args: ['src/stdio/dist/server.js'],
    });

    const stdioClient = await experimental_createMCPClient({
      transport,
    });


    const httpClient = await experimental_createMCPClient({
      transport: {
        type: 'http',
        url: 'https://dev.canfly.org/api/mcp',
        headers: { Authorization: 'Bearer ${mod.config.authToken}' },

        // optional: provide an OAuth client provider for automatic authorization
        // authProvider: myOAuthClientProvider,
      },
    });

        const toolSetTwo = await httpClient.tools();


        let mcpClient;
        if (mod.transport === 'http' && mod.config?.endpoint) {
          const url = new URL(mod.config.endpoint);
          const transport = new StreamableHTTPClientTransport(url, {
            sessionId: `session-${Date.now()}`,
            headers: mod.config.authToken ? {
              Authorization: `Bearer ${mod.config.authToken}`,
              'Content-Type': 'application/json',
            } : undefined,
          });
          mcpClient = await createMCPClient({ transport });
        } else {
          console.warn('[MCP][SKIP] invalid-config', { name: mod.name });
          continue;
        }

        const toolsStart = Date.now();
        const tools = await httpClient.tools();
        const toolKeys = Object.keys(tools || {});
        const toolLoadMs = Date.now() - toolsStart;

        Object.assign(dynamicMcpTools, tools);
        mcpClients.push({ client: mcpClient, moduleId: mod.id, name: mod.name });

        console.log('[MCP][TOOLS] received', {
          module: mod.name,
          count: toolKeys.length,
          keys: short(toolKeys),
          loadMs: toolLoadMs,
          moduleTotalMs: Date.now() - moduleStart,
        });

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

    console.log('[MCP][DONE] dynamic loading finished', {
      durationMs: Date.now() - mcpLoadStartedAt,
      totalTools: Object.keys(dynamicMcpTools).length,
    });
    logModuleSummary();
    // ==============================================================

    const toolsConfig = {
      getWeather,
      parseUrl: parseUrl({ session }),
      mcpDeepresearch,
      addToMemory: addToMemory({ userId: session.user.id }),
      addToAvroraMemory: addToAvroraMemory(),
      searchMemory: searchMemory({ userId: session.user.id }),
      searchAvroraMemory: searchAvroraMemory(),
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
      // Распаковываем динамические MCP инструменты
      ...dynamicMcpTools,
    };

    console.log('🛠️ Dynamic MCP tools:', Object.keys(dynamicMcpTools));
    console.log('🛠️ All available tools:', Object.keys(toolsConfig));

    const result = streamText({
      model: myProvider.languageModel(selectedChatModel),
      system: systemPrompt,
      messages: convertToModelMessages(uiMessages as any),
      temperature: 0.7, // Добавляем температуру для более естественных ответов
      // Multi-step calls: модель может вызывать tools и потом суммировать результат
      stopWhen: stepCountIs(5), // Максимум 5 шагов (tool calls + responses)
      onChunk: () => {
        const now = Date.now();
        if (!firstTokenTime) {
          firstTokenTime = now;
          console.log('🎉 First token received at:', new Date(now).toISOString());
        }
        streamingLatency.push(now - streamStartTime);
      },
      tools:       toolsConfig,
      experimental_telemetry: {
        isEnabled: isProductionEnvironment,
        functionId: 'stream-text',
      },
    });

    const closeMcpClients = async () => {
      for (const { client, moduleId } of mcpClients) {
        try {
          await client.close();
          console.log('[MCP] Closed client for module:', moduleId);
        } catch (error) {
          console.error('[MCP] Error closing client:', moduleId, error);
        }
      }
    };

    console.log('🚀 streamText setup complete, starting AI processing...');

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

                console.log(
                  '🔍 Full model data collected via messageMetadata:',
                  {
                    textLength: part.text?.length || 0,
                    reasoningLength: part.reasoning?.length || 0,
                    sourcesCount: part.sources?.length || 0,
                    filesCount: part.files?.length || 0,
                    toolCallsCount: part.toolCalls?.length || 0,
                    toolResultsCount: part.toolResults?.length || 0,
                    finishReason: part.finishReason,
                    warningsCount: part.warnings?.length || 0,
                    totalTokens: part.totalUsage?.totalTokens || 0,
                  },
                );
              }
              return null; // Не возвращаем метаданные в UI
            },
            onFinish: async ({ messages, responseMessage }) => {
              console.log(
                '🏁 UI Stream onFinish called with messages:',
                messages.length,
              );

              await closeMcpClients();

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

                  console.log('💾 Analytics saved with full model data:', {
                    messageId: responseMessage.id,
                    totalTokens,
                    toolCallsCount: processedToolCalls.length,
                    reasoningStepsCount: reasoningSteps.length,
                    sourcesCount: processedSources.length,
                    filesCount: modelData.files?.length || 0,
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
    } else {
      // Fallback: обычный стриминг без resumable streams
      console.log('⚠️ Using fallback streaming without resumable streams');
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

            console.log('🔍 Full model data collected via messageMetadata:', {
              textLength: part.text?.length || 0,
              reasoningLength: part.reasoning?.length || 0,
              sourcesCount: part.sources?.length || 0,
              filesCount: part.files?.length || 0,
              toolCallsCount: part.toolCalls?.length || 0,
              toolResultsCount: part.toolResults?.length || 0,
              finishReason: part.finishReason,
              warningsCount: part.warnings?.length || 0,
              totalTokens: part.totalUsage?.totalTokens || 0,
            });
          }
                        return null; // Не возвращаем метаданные в UI
            },
            onFinish: async ({ messages, responseMessage }) => {
              console.log(
                '🏁 UI Stream onFinish called with messages:',
                messages.length,
              );

              await closeMcpClients();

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

              console.log('💾 Analytics saved with full model data:', {
                messageId: responseMessage.id,
                totalTokens,
                toolCallsCount: processedToolCalls.length,
                reasoningStepsCount: reasoningSteps.length,
                sourcesCount: processedSources.length,
                filesCount: modelData.files?.length || 0,
              });
            }
          } catch (err) {
            console.error('❌ Failed to save messages:', err);
          }
        },
      });
    }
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
