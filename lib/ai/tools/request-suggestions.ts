import { z } from 'zod';
import type { Session } from 'next-auth';
import { type DataStreamWriter, streamObject, tool } from 'ai';
import { getDocumentById, saveSuggestions } from '@/lib/db/queries';
import type { Suggestion } from '@/lib/db/schema';
import { generateUUID } from '@/lib/utils';
import { myProvider } from '../providers';

interface RequestSuggestionsProps {
  session: Session;
  dataStream: DataStreamWriter;
}

export const requestSuggestions = ({
  session,
  dataStream,
}: RequestSuggestionsProps) =>
  tool({
    description: 'Запросить предложения по улучшению документа',
    parameters: z.object({
      documentId: z
        .string()
        .describe('ID документа, для которого запрашиваются предложения'),
    }),
    execute: async ({ documentId }) => {
      const document = await getDocumentById({ id: documentId });

      if (!document || !document.content) {
        return {
          error: 'Документ не найден',
        };
      }

      const suggestions: Array<
        Omit<Suggestion, 'userId' | 'createdAt' | 'documentCreatedAt'>
      > = [];

      const { elementStream } = streamObject({
        model: myProvider.languageModel('artifact-model'),
        system:
          'Вы - помощник по написанию текстов. Получив текст, предложите улучшения и опишите изменения. Очень важно, чтобы правки содержали полные предложения, а не просто слова. Максимум 5 предложений.',
        prompt: document.content,
        output: 'array',
        schema: z.object({
          originalSentence: z.string().describe('Оригинальное предложение'),
          suggestedSentence: z.string().describe('Предлагаемое предложение'),
          description: z.string().describe('Описание предложения'),
        }),
      });

      for await (const element of elementStream) {
        const suggestion = {
          originalText: element.originalSentence,
          suggestedText: element.suggestedSentence,
          description: element.description,
          id: generateUUID(),
          documentId: documentId,
          isResolved: false,
        };

        dataStream.writeData({
          type: 'suggestion',
          content: suggestion,
        });

        suggestions.push(suggestion);
      }

      if (session.user?.id) {
        const userId = session.user.id;

        await saveSuggestions({
          suggestions: suggestions.map((suggestion) => ({
            ...suggestion,
            userId,
            createdAt: new Date(),
            documentCreatedAt: document.createdAt,
          })),
        });
      }

      return {
        id: documentId,
        title: document.title,
        kind: document.kind,
        message: 'Предложения были добавлены к документу',
      };
    },
  });
