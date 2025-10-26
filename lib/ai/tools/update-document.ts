import { type UIMessageStreamWriter, tool } from 'ai';
import type { Session } from 'next-auth';
import { z } from 'zod/v3';
import { getDocumentById } from '@/lib/db/queries';
import { documentHandlersByArtifactKind } from '@/lib/artifacts/server';

interface UpdateDocumentProps {
  session: Session;
  dataStream: UIMessageStreamWriter;
}

export const updateDocument = ({ session, dataStream }: UpdateDocumentProps) =>
  tool({
    description: 'Update a document with the given description.',
    inputSchema: z.object({
      id: z.string().uuid().describe('UUID документа, который нужно обновить'),
      description: z
        .string()
        .describe('The description of changes that need to be made'),
    }),
    execute: async ({ id, description }) => {
      const document = await getDocumentById({ id });

      if (!document) {
        return {
          error: 'Document not found',
        };
      }

      (dataStream as any).write({
        type: 'data',
        value: [
          { type: 'clear', content: document.title },
          {
            type: 'tool-progress',
            content: {
              tool: 'updateDocument',
              stage: 'start',
              message: 'Начинаю обновление',
            },
          },
        ],
      });

      const documentHandler = documentHandlersByArtifactKind.find(
        (documentHandlerByArtifactKind) =>
          documentHandlerByArtifactKind.kind === document.kind,
      );

      if (!documentHandler) {
        throw new Error(`No document handler found for kind: ${document.kind}`);
      }

      // 🧠 Логи входных параметров модели (обновление документа)
      console.log('🧠 Входные параметры модели (обновление документа):', {
        id,
        document: {
          id: document.id,
          title: document.title,
          kind: document.kind,
        },
        description,
        sessionUser: {
          name: session.user?.name,
          email: session.user?.email,
        },
      });

      let errorMessage: string | null = null;

      try {
        await documentHandler.onUpdateDocument({
          document,
          description,
          dataStream,
          session,
        });
        console.log('✅ Document handler onUpdateDocument completed');
      } catch (error) {
        console.error('❌ Error in documentHandler.onUpdateDocument:', error);
        errorMessage =
          error instanceof Error ? error.message : 'Неизвестная ошибка';

        // Отправляем ошибку в dataStream вместо throw
        (dataStream as any).write({
          type: 'data',
          value: [
            { type: 'error', content: errorMessage },
            {
              type: 'tool-progress',
              content: {
                tool: 'updateDocument',
                stage: 'finish',
                message: 'Ошибка обновления',
              },
            },
          ],
        });
      }

      (dataStream as any).write({
        type: 'data',
        value: [
          { type: 'finish', content: '' },
          {
            type: 'tool-progress',
            content: {
              tool: 'updateDocument',
              stage: 'finish',
              message: 'Обновление завершено',
            },
          },
        ],
      });

      return {
        id,
        title: document.title,
        kind: document.kind,
        content: errorMessage
          ? `Не удалось обновить документ: ${errorMessage}. Сообщи пользователю об этой проблеме.`
          : 'Документ успешно обновлён.',
      };
    },
  });
