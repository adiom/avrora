import { createResumableStreamContext, type ResumableStreamContext } from 'resumable-stream';
import { after } from 'next/server';

let globalStreamContext: ResumableStreamContext | null = null;

export function getStreamContext() {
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