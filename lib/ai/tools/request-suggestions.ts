import { z } from 'zod/v3';
import type { Session } from 'next-auth';
import { type UIMessageStreamWriter, streamObject, tool } from 'ai';
import { getDocumentById, saveSuggestions } from '@/lib/db/queries';
import type { Suggestion } from '@/lib/db/schema';
import { generateUUID } from '@/lib/utils';
import { myProvider } from '../providers';

interface RequestSuggestionsProps {
  session: Session;
  dataStream: UIMessageStreamWriter;
}

export const requestSuggestions = ({
  session,
  dataStream,
}: RequestSuggestionsProps) =>
  tool({
    description:
      'Запросить предложения по улучшению СУЩЕСТВУЮЩЕГО документа. Используй только при явном запросе пользователя и только если известен точный UUID документа.',
    inputSchema: z.object({
      documentId: z
        .string()
        .uuid()
        .describe(
          'UUID существующего документа (формат xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx). Не придумывай ID.',
        ),
    }),
    execute: async ({ documentId }) => {
      // Дополнительная защита, даже при zod-uuid
      const uuidRegex =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!uuidRegex.test(documentId)) {
        return {
          error:
            'Некорректный ID документа. Используйте только UUID существующих документов.',
        };
      }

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

        dataStream.write({
          type: 'data',

          value: [
            {
              type: 'suggestion',
              content: suggestion,
            },
          ],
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
