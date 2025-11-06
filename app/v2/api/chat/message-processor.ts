import { generateUUID } from '@/lib/utils';

export function processMessages(previousMessages: any[]) {
  return previousMessages.map((msg) => {
    if (msg.role === 'assistant' && Array.isArray(msg.parts)) {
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

      // Фильтруем части сообщения
      const cleanedParts = msg.parts.filter((part: any) => {
        // Оставляем текстовые части
        if (typeof part === 'string') {
          return true;
        }

        // Handle legacy tool-call format
        if (part.type === 'tool-call') {
          const toolCallId = part.toolCallId;
          const hasResult = completedToolCallIds.has(toolCallId);

          if (!hasResult) {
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

          if (!hasResult) {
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

        // Convert legacy 'tool' parts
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
    }
    if (msg.role === 'tool') {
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
}
