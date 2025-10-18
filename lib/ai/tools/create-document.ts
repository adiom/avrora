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

      (dataStream as any).write({
        type: 'data',
        value: [
          {
            type: 'tool-progress',
            content: {
              tool: 'createDocument',
              stage: 'start',
              message: 'Старт генерации документа',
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
        console.error('❌ No document handler found for kind:', kind);
        throw new Error(`No document handler found for kind: ${kind}`);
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
      } catch (error) {
        console.error('❌ Error in documentHandler.onCreateDocument:', error);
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
                tool: 'createDocument',
                stage: 'finish',
                message: 'Ошибка генерации документа',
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
              tool: 'createDocument',
              stage: 'finish',
              message: 'Завершено',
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
          ? `Не удалось создать документ: ${errorMessage}. Сообщи пользователю об этой проблеме.`
          : 'Документ успешно создан и отображается пользователю.',
      };
      console.log('✅ createDocument completed:', result);

      return result;
    },
  });
