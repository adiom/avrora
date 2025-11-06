'use client';

import { useChat } from '@ai-sdk/react';
import { useEffect, useRef } from 'react';
import { artifactDefinitions } from './artifact';
import { initialArtifactData, useArtifact } from '@/hooks/use-artifact';
import { useDataStream } from './data-stream-provider';

export type DataStreamDelta = {
  type:
    | 'text-delta'
    | 'code-delta'
    | 'sheet-delta'
    | 'image-delta'
    | 'title'
    | 'id'
    | 'clear'
    | 'finish'
    | 'kind'
    | 'tool-progress'
    | 'url_analysis_status'
    | 'url_content'
    | 'url_analysis'
    | 'url_analysis_error'
    | 'data-appendMessage'
    | 'data-usage'
    | 'suggestion'
    | 'superartifact-init'
    | 'superartifact-open'
    | 'superartifact-status'
    | 'superartifact-error'
    | 'superartifact-metrics';
  content: any;
};

export default function DataStreamHandler({ id }: { id: string }) {
  const chatHelpers = useChat({ id });
  const { artifact, setArtifact, setMetadata } = useArtifact();
  const lastProcessedIndex = useRef(-1);
  const { setDataStream } = useDataStream();

  useEffect(() => {
    const dataStream = (chatHelpers as any)?.data as any[] | undefined;
    console.log('[DataStreamHandler] useEffect triggered, dataStream:', dataStream?.length || 0, 'items');
    if (!dataStream?.length) {
      return;
    }

    const newDeltas = dataStream.slice(lastProcessedIndex.current + 1);
    lastProcessedIndex.current = dataStream.length - 1;

    // Прокидываем в глобальный провайдер (для внешних виджетов)
    setDataStream((prev) => [...prev, ...(newDeltas as any)]);

    (newDeltas as DataStreamDelta[]).forEach((delta: DataStreamDelta) => {
      // Тосты прогресса инструментов
      if (delta.type === 'tool-progress') {
        const { tool, stage, message } = delta.content || {};
        const _text = `${tool ?? 'tool'}: ${message ?? stage}`;
      }

      // Тосты статуса URL анализа
      if (delta.type === 'url_analysis_status') {
        const { status, message } = delta.content || {};
      }
      if (delta.type === 'url_analysis_error') {
      }

      // Обработка SuperArtifact событий
      if (delta.type === 'superartifact-open') {
        console.log('[DataStreamHandler] Received superartifact-open:', delta.content);
        // Отправляем кастомное событие для открытия модалки
        window.dispatchEvent(new CustomEvent('openSuperArtifactModal', {
          detail: delta.content
        }));
        console.log('[DataStreamHandler] Dispatched openSuperArtifactModal event');
      }

      if (delta.type === 'superartifact-status') {
        // Отправляем событие о статусе
        window.dispatchEvent(new CustomEvent('superArtifactStatus', {
          detail: delta.content
        }));
      }

      if (delta.type === 'superartifact-error') {
        // Отправляем событие об ошибке
        window.dispatchEvent(new CustomEvent('superArtifactError', {
          detail: delta.content
        }));
      }

      const artifactDefinition = artifactDefinitions.find(
        (artifactDefinition) => artifactDefinition.kind === artifact.kind,
      );

      if (artifactDefinition?.onStreamPart) {
        artifactDefinition.onStreamPart({
          streamPart: delta,
          setArtifact,
          setMetadata,
        });
      }

      setArtifact((draftArtifact) => {
        if (!draftArtifact) {
          return { ...initialArtifactData, status: 'streaming' };
        }

        switch (delta.type) {
          case 'id':
            return {
              ...draftArtifact,
              documentId: delta.content as string,
              status: 'streaming',
            };

          case 'title':
            return {
              ...draftArtifact,
              title: delta.content as string,
              status: 'streaming',
            };

          case 'kind':
            return {
              ...draftArtifact,
              kind: delta.content as any,
              status: 'streaming',
            };

          case 'clear':
            return {
              ...draftArtifact,
              content: '',
              status: 'streaming',
            };

          case 'finish':
            return {
              ...draftArtifact,
              status: 'idle',
            };

          default:
            return draftArtifact;
        }
      });
    });
  }, [chatHelpers, setArtifact, setMetadata, artifact, setDataStream]);

  return null;
}
