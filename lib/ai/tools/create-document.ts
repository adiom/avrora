import { generateUUID } from '@/lib/utils';
import { type UIMessageStreamWriter, tool } from 'ai';
import { z } from 'zod/v3';
import type { Session } from 'next-auth';
import {
  artifactKinds,
  documentHandlersByArtifactKind,
} from '@/lib/artifacts/server';
import type { ArtifactBrief } from '@/lib/ai/brief';

interface CreateDocumentProps {
  session: Session;
  dataStream: UIMessageStreamWriter;
  defaultBrief?: ArtifactBrief;
}

export const createDocument = ({
  session,
  dataStream,
  defaultBrief,
}: CreateDocumentProps) =>
  tool({
    description:
      'Create a document for a writing or content creation activities. This tool will call other functions that will generate the contents of the document based on the title and kind.',
    inputSchema: z.object({
      title: z.string(),
      kind: z.enum(artifactKinds),
      brief: z
        .object({
          goal: z.string().optional(),
          audience: z.string().optional(),
          tone: z.string().optional(),
          constraints: z.array(z.string()).optional(),
          sources: z.array(z.string()).optional(),
          successCriteria: z.array(z.string()).optional(),
        })
        .optional(),
      sourceMessageIds: z.array(z.string()).optional(),
      style: z.string().optional(),
    }),
    execute: async ({ title, kind, brief }) => {
      console.log('🔄 createDocument called with:', { title, kind });

      const id = generateUUID();
      console.log('📝 Generated document ID:', id);

      // Логирование данных создания документа
      const logData = {
        id,
        title,
        kind,
        brief: brief ?? defaultBrief,
        sessionUser: {
          name: session.user?.name,
          email: session.user?.email,
        },
        timestamp: new Date().toISOString(),
        page: '/api/chat',
      };
      console.log('📊 Document creation log:', logData);

      // Этап 1: Начало генерации
      (dataStream as any).write({
        type: 'data',
        value: [
          {
            type: 'tool-progress',
            content: {
              tool: 'createDocument',
              stage: 'start',
              message: 'Начинаю создание документа...',
            },
          },
        ],
      });

      // Этап 2: Поиск обработчика документа
      (dataStream as any).write({
        type: 'data',
        value: [
          {
            type: 'tool-progress',
            content: {
              tool: 'createDocument',
              stage: 'search-handler',
              message: `Ищу обработчик для типа "${kind}"...`,
            },
          },
        ],
      });

      (dataStream as any).write({
        type: 'data',
        value: [
          {
            type: 'kind',
            content: kind,
          },
        ],
      });
      console.log('📤 Wrote kind to dataStream:', kind);

      (dataStream as any).write({
        type: 'data',
        value: [
          {
            type: 'id',
            content: id,
          },
        ],
      });
      console.log('📤 Wrote id to dataStream:', id);

      (dataStream as any).write({
        type: 'data',
        value: [
          {
            type: 'title',
            content: title,
          },
        ],
      });
      console.log('📤 Wrote title to dataStream:', title);

      (dataStream as any).write({
        type: 'data',
        value: [
          {
            type: 'clear',
            content: '',
          },
        ],
      });
      console.log('📤 Wrote clear to dataStream');

      const documentHandler = documentHandlersByArtifactKind.find(
        (documentHandlerByArtifactKind) =>
          documentHandlerByArtifactKind.kind === kind,
      );

      if (!documentHandler) {
        const errorMsg = `Обработчик не найден для типа документа: ${kind}. Доступные типы: ${artifactKinds.join(', ')}`;
        console.error('❌', errorMsg);

        (dataStream as any).write({
          type: 'data',
          value: [
            {
              type: 'tool-progress',
              content: {
                tool: 'createDocument',
                stage: 'error',
                message: `❌ ${errorMsg}`,
              },
            },
          ],
        });

        throw new Error(errorMsg);
      }
      console.log('✅ Found document handler for kind:', kind);

      // 🧠 Логи входных параметров модели (создание документа)
      console.log('🧠 Входные параметры модели (создание документа):', {
        id,
        title,
        kind,
        brief: brief ?? defaultBrief,
        sessionUser: {
          name: session.user?.name,
          email: session.user?.email,
        },
      });

      // Этап 3: Генерация контента
      (dataStream as any).write({
        type: 'data',
        value: [
          {
            type: 'tool-progress',
            content: {
              tool: 'createDocument',
              stage: 'generating',
              message: `Генерирую контент для "${title}"...`,
            },
          },
        ],
      });

      let errorMessage: string | null = null;

      try {
        await documentHandler.onCreateDocument({
          id,
          title,
          dataStream,
          session,
          brief: brief ?? defaultBrief,
        });
        console.log('✅ Document handler onCreateDocument completed');

        // Этап 4: Успешное завершение
        (dataStream as any).write({
          type: 'data',
          value: [
            {
              type: 'tool-progress',
              content: {
                tool: 'createDocument',
                stage: 'success',
                message: `✅ Документ "${title}" успешно создан!`,
              },
            },
          ],
        });
      } catch (error) {
        console.error('❌ Error in documentHandler.onCreateDocument:', error);

        // Определяем тип ошибки и создаем понятное сообщение
        let userFriendlyMessage = 'Неизвестная ошибка при создании документа';

        if (error instanceof Error) {
          if (error.message.includes('timeout')) {
            userFriendlyMessage =
              'Превышено время ожидания при генерации документа. Попробуйте с более коротким текстом.';
          } else if (error.message.includes('rate limit')) {
            userFriendlyMessage =
              'Превышен лимит запросов. Подождите немного и попробуйте снова.';
          } else if (error.message.includes('insufficient credits')) {
            userFriendlyMessage =
              'Недостаточно кредитов для генерации документа. Проверьте баланс.';
          } else if (error.message.includes('content policy')) {
            userFriendlyMessage =
              'Содержание не соответствует правилам безопасности. Измените запрос.';
          } else {
            userFriendlyMessage = `Ошибка при генерации: ${error.message}`;
          }
        }

        errorMessage = userFriendlyMessage;

        // Этап 5: Ошибка при генерации
        (dataStream as any).write({
          type: 'data',
          value: [
            {
              type: 'tool-progress',
              content: {
                tool: 'createDocument',
                stage: 'error',
                message: `❌ ${errorMessage}`,
              },
            },
            { type: 'error', content: errorMessage },
          ],
        });
      }

      // Финальное завершение
      (dataStream as any).write({
        type: 'data',
        value: [
          { type: 'finish', content: '' },
          {
            type: 'tool-progress',
            content: {
              tool: 'createDocument',
              stage: 'complete',
              message: errorMessage
                ? `Завершено с ошибкой`
                : `Завершено успешно`,
            },
          },
        ],
      });
      console.log('📤 Wrote finish to dataStream');

      const result = {
        id,
        title,
        kind,
        content: errorMessage
          ? `Не удалось создать документ "${title}": ${errorMessage}. Пожалуйста, попробуйте снова или обратитесь к администратору.`
          : `Документ "${title}" типа "${kind}" успешно создан и готов к использованию.`,
      };
      console.log('✅ createDocument completed:', result);

      return result;
    },
  });
