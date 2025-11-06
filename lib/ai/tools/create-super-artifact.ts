/**
 * createSuperArtifact AI Tool
 *
 * AI инструмент для создания SuperArtifact с поддержкой всех типов
 * и продвинутых возможностей
 */

import { generateUUID } from '@/lib/utils';
import { type UIMessageStreamWriter, tool } from 'ai';
import { z } from 'zod';
import type { Session } from 'next-auth';
import { StreamManager } from '@/lib/superartifact/core/StreamManager';
import { saveSuperArtifact } from '@/lib/db/queries';
import { myProvider } from '@/lib/ai/providers';
import { smoothStream, streamText, streamObject } from 'ai';
import type { ArtifactBrief } from '@/lib/ai/brief';
import { makeSystemFromBrief } from '@/lib/ai/brief';

interface CreateSuperArtifactProps {
  session: Session;
  dataStream: UIMessageStreamWriter;
  defaultBrief?: ArtifactBrief;
}

// Типы артефактов с их конфигурацией
const ARTIFACT_CONFIGS = {
  text: {
    name: 'Текст',
    icon: '📝',
    model: 'artifact-model',
    systemPrompt: 'Создай текстовый документ с форматированием Markdown. Используй заголовки, списки, выделение текста для структурирования.',
    streaming: 'word',
  },
  code: {
    name: 'Код',
    icon: '💻',
    model: 'artifact-model',
    systemPrompt: 'Создай исполняемый код. Добавь комментарии, правильную структуру, обработку ошибок. Код должен быть готов к запуску.',
    streaming: 'line',
    schema: z.object({
      code: z.string(),
      language: z.string(),
      dependencies: z.record(z.string()).optional(),
    }),
  },
  react: {
    name: 'React компонент',
    icon: '⚛️',
    model: 'artifact-model',
    systemPrompt: 'Создай React компонент с современными практиками: хуки, TypeScript, styled-components или Tailwind. Компонент должен быть переиспользуемым.',
    streaming: 'line',
    schema: z.object({
      code: z.string(),
      dependencies: z.record(z.string()).optional(),
      props: z.array(z.object({
        name: z.string(),
        type: z.string(),
        required: z.boolean(),
      })).optional(),
    }),
  },
  python: {
    name: 'Python скрипт',
    icon: '🐍',
    model: 'artifact-model',
    systemPrompt: 'Создай Python скрипт с чистым кодом, type hints, docstrings. Используй современный Python 3.10+.',
    streaming: 'line',
    schema: z.object({
      code: z.string(),
      requirements: z.array(z.string()).optional(),
    }),
  },
  diagram: {
    name: 'Диаграмма',
    icon: '📊',
    model: 'artifact-model',
    systemPrompt: 'Создай диаграмму в формате Mermaid. Сделай её информативной и красивой.',
    streaming: 'line',
    schema: z.object({
      mermaidCode: z.string(),
      type: z.enum(['flowchart', 'sequence', 'class', 'state', 'er', 'gantt', 'pie']),
    }),
  },
  table: {
    name: 'Таблица',
    icon: '📊',
    model: 'artifact-model',
    systemPrompt: 'Создай таблицу с данными в формате CSV. Добавь заголовки колонок, правильные типы данных.',
    streaming: 'line',
    schema: z.object({
      csv: z.string(),
      columns: z.array(z.object({
        name: z.string(),
        type: z.enum(['string', 'number', 'date', 'boolean']),
      })),
    }),
  },
  image: {
    name: 'Изображение',
    icon: '🎨',
    model: 'google/gemini-2.5-flash-image-preview',
    systemPrompt: 'Создай изображение по описанию.',
    streaming: false,
    useOpenRouter: true,
  },
} as const;

export const createSuperArtifact = ({
  session,
  dataStream,
  defaultBrief,
}: CreateSuperArtifactProps) =>
  tool({
    description: 'Создаёт SuperArtifact - продвинутый артефакт с поддержкой выполнения кода, коллаборации и AI-редактирования',
    inputSchema: z.object({
      title: z.string().describe('Название артефакта'),
      type: z.enum([
        'text', 'code', 'react', 'python', 'node',
        'diagram', 'table', 'image', 'music', 'video', '3d'
      ] as const).describe('Тип артефакта'),
      brief: z
        .object({
          goal: z.string().optional(),
          audience: z.string().optional(),
          tone: z.string().optional(),
          constraints: z.array(z.string()).optional(),
          sources: z.array(z.string()).optional(),
          successCriteria: z.array(z.string()).optional(),
        })
        .optional()
        .describe('Дополнительные инструкции'),
      language: z.string().optional().describe('Язык программирования для code артефактов'),
      framework: z.enum(['react', 'vue', 'angular', 'svelte', 'vanilla']).optional(),
      enableCollaboration: z.boolean().default(false),
      enableExecution: z.boolean().default(true),
    }),
    execute: async ({ title, type, brief, language, framework, enableCollaboration, enableExecution }) => {
      const id = generateUUID();
      const streamManager = new StreamManager({
        enableSpeculation: true,
        throttleMs: 30, // Быстрее для лучшего UX
        onDelta: (delta) => {
          // Отправляем дельту в поток данных
          (dataStream as any).write({
            type: 'data',
            value: [delta],
          });
        },
        onError: (error) => {
          console.error('❌ StreamManager error:', error);
        },
      });

      try {
        // Начинаем стриминг
        streamManager.start();

        // Отправляем метаданные
        (dataStream as any).write({
          type: 'data',
          value: [
            { type: 'superartifact-init', content: { id, type, title } },
            { type: 'superartifact-status', content: 'initializing' },
          ],
        });

        // Получаем конфигурацию для типа
        const config = ARTIFACT_CONFIGS[type as keyof typeof ARTIFACT_CONFIGS] || ARTIFACT_CONFIGS.text;

        // Строим системный промпт
        const systemPrompt = `${makeSystemFromBrief(brief ?? defaultBrief, type)}

${config.systemPrompt}

${language ? `Язык программирования: ${language}` : ''}
${framework ? `Фреймворк: ${framework}` : ''}

ВАЖНО: Создай полноценный, готовый к использованию артефакт.`;

        // Генерируем контент
        if (type === 'image') {
          // Специальная обработка для изображений через OpenRouter
          const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
              'Content-Type': 'application/json',
              'X-Title': 'Avrora SuperArtifact',
              'HTTP-Referer': 'https://avrora.click',
            },
            body: JSON.stringify({
              model: config.model,
              messages: [
                {
                  role: 'user',
                  content: title,
                },
              ],
              modalities: ['image', 'text'],
            }),
          });

          if (!response.ok) {
            throw new Error(`OpenRouter API error: ${response.status}`);
          }

          const result = await response.json();
          const images = result.choices?.[0]?.message?.images;

          if (!images || images.length === 0) {
            throw new Error('No images generated');
          }

          const base64Data = images[0].image_url.url.split(',')[1];
          streamManager.addToken(base64Data);

        } else if (config.schema) {
          // Генерация структурированного контента
          const { fullStream } = streamObject({
            model: myProvider.languageModel(config.model),
            system: systemPrompt,
            prompt: title,
            schema: config.schema,
          });

          for await (const delta of fullStream) {
            if (delta.type === 'object') {
              const content = JSON.stringify(delta.object, null, 2);
              const tokens = content.split('');
              streamManager.addTokens(tokens);
            }
          }

        } else {
          // Генерация текстового контента
          const { fullStream } = streamText({
            model: myProvider.languageModel(config.model),
            system: systemPrompt,
            prompt: title,
            temperature: 0.7,
            experimental_transform: config.streaming ? smoothStream({ chunking: config.streaming as any }) : undefined,
          });

          for await (const delta of fullStream) {
            if (delta.type === 'text-delta') {
              streamManager.addToken(delta.text);
            }
          }
        }

        // Завершаем стриминг
        streamManager.end();

        // Сохраняем в БД
        if (session?.user?.id) {
          await saveSuperArtifact({
            id,
            title,
            type,
            content: streamManager.getMetrics().totalTokens > 0 ? 'generated' : '',
            userId: session.user.id,
            metadata: {
              language,
              framework,
              enableCollaboration,
              enableExecution,
              brief: brief ?? defaultBrief,
            },
          });
        }

        // Отправляем финальный статус
        (dataStream as any).write({
          type: 'data',
          value: [
            { type: 'superartifact-status', content: 'completed' },
            { type: 'superartifact-metrics', content: streamManager.getMetrics() },
          ],
        });

        return {
          id,
          title,
          type,
          status: 'completed',
          metrics: streamManager.getMetrics(),
        };

      } catch (error) {
        console.error('❌ Error in createSuperArtifact:', error);
        streamManager.error(error instanceof Error ? error : new Error('Unknown error'));

        (dataStream as any).write({
          type: 'data',
          value: [
            { type: 'superartifact-status', content: 'error' },
            { type: 'superartifact-error', content: error instanceof Error ? error.message : 'Unknown error' },
          ],
        });

        throw error;

      } finally {
        streamManager.dispose();
      }
    },
  });

/**
 * updateSuperArtifact - обновление существующего артефакта
 */
export const updateSuperArtifact = ({
  session,
  dataStream,
}: CreateSuperArtifactProps) =>
  tool({
    description: 'Обновляет существующий SuperArtifact с использованием AI',
    inputSchema: z.object({
      artifactId: z.string(),
      instruction: z.string().describe('Что нужно изменить'),
      mode: z.enum(['edit', 'refactor', 'optimize', 'fix', 'extend']).optional(),
    }),
    execute: async ({ artifactId, instruction, mode = 'edit' }) => {
      // Здесь логика обновления артефакта
      // Загружаем существующий артефакт из БД
      // Применяем изменения через AI
      // Сохраняем новую версию

      return {
        artifactId,
        status: 'updated',
        mode,
      };
    },
  });