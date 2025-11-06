import {
  createResumableStreamContext,
  type ResumableStreamContext,
} from 'resumable-stream';
import { after } from 'next/server';

let globalStreamContext: ResumableStreamContext | null = null;

export function getStreamContext() {
  if (!globalStreamContext) {
    try {
      globalStreamContext = createResumableStreamContext({
        waitUntil: after,
      });
    } catch (error: any) {
      if (error.message.includes('REDIS_URL')) {
      } else if (
        error.code === 'ECONNREFUSED' ||
        error.message.includes('ECONNREFUSED')
      ) {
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
