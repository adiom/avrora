import { tool } from 'ai';
import { z } from 'zod';

export const mcpDeepresearch = tool({
  description: 'Perform deep research using MCP',
  parameters: z.object({
    query: z.string().describe('The search query to research'),
    depth: z
      .number()
      .min(1)
      .max(5)
      .default(2)
      .describe('Depth of research (1-5)'),
    breadth: z
      .number()
      .min(1)
      .max(5)
      .default(3)
      .describe('Breadth of research (1-5)'),
  }),
  execute: async ({ query, depth, breadth }) => {
    try {
      const response = await fetch('http://localhost:8000/mcp/stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query,
          depth,
          breadth,
        }),
      });

      if (!response.ok) {
        throw new Error(`MCP deepresearch failed: ${response.statusText}`);
      }

      if (!response.body) {
        throw new Error('No response body from MCP deepresearch');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let result = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        result += chunk;
      }

      // Форматируем результат в markdown
      const formattedResult = `# Результаты исследования: ${query}

## Параметры исследования
- Глубина: ${depth}/5
- Широта: ${breadth}/5

## Основные выводы
${result}

---
*Исследование проведено с помощью MCP Deepresearch*`;

      return formattedResult;
    } catch (error) {
      console.error('MCP deepresearch error:', error);
      return `Ошибка при выполнении исследования: ${error.message}`;
    }
  },
});
