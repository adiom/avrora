import { generateUUID } from '@/lib/utils';
import { type DataStreamWriter, tool } from 'ai';
import { z } from 'zod';
import type { Session } from 'next-auth';
import {
  artifactKinds,
  documentHandlersByArtifactKind,
} from '@/lib/artifacts/server';

interface CreateDocumentProps {
  session: Session;
  dataStream: DataStreamWriter;
}

export const createDocument = ({ session, dataStream }: CreateDocumentProps) =>
  tool({
    description:
      'Create a document for a writing or content creation activities. This tool will call other functions that will generate the contents of the document based on the title and kind.',
    parameters: z.object({
      title: z.string(),
      kind: z.enum(artifactKinds),
    }),
    execute: async ({ title, kind }) => {
      console.log('🔄 createDocument called with:', { title, kind });

      const id = generateUUID();
      console.log('📝 Generated document ID:', id);

      dataStream.writeData({
        type: 'kind',
        content: kind,
      });
      console.log('📤 Wrote kind to dataStream:', kind);

      dataStream.writeData({
        type: 'id',
        content: id,
      });
      console.log('📤 Wrote id to dataStream:', id);

      dataStream.writeData({
        type: 'title',
        content: title,
      });
      console.log('📤 Wrote title to dataStream:', title);

      dataStream.writeData({
        type: 'clear',
        content: '',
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
        sessionUser: {
          name: session.user?.name,
          email: session.user?.email,
        },
      });

      try {
        await documentHandler.onCreateDocument({
          id,
          title,
          dataStream,
          session,
        });
        console.log('✅ Document handler onCreateDocument completed');
      } catch (error) {
        console.error('❌ Error in documentHandler.onCreateDocument:', error);
        throw error;
      }

      dataStream.writeData({ type: 'finish', content: '' });
      console.log('📤 Wrote finish to dataStream');

      const result = {
        id,
        title,
        kind,
        content: 'A document was created and is now visible to the user.',
      };
      console.log('✅ createDocument completed successfully:', result);

      return result;
    },
  });
