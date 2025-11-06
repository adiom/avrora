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
import { streamText, streamObject } from 'ai';
import type { ArtifactBrief } from '@/lib/ai/brief';
import { makeSystemFromBrief } from '@/lib/ai/brief';

interface CreateSuperArtifactProps {
  session: Session;
  dataStream?: UIMessageStreamWriter;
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
  node: {
    name: 'Node.js приложение',
    icon: '🟢',
    model: 'artifact-model',
    systemPrompt: 'Создай минимальное Node.js приложение (TypeScript предпочтительно) с package.json, инструкциями по запуску и комментариями.',
    streaming: 'line',
    schema: z.object({
      code: z.string(),
      dependencies: z.record(z.string()).optional(),
      scripts: z.record(z.string()).optional(),
    }),
  },
  music: {
    name: 'Музыка',
    icon: '🎵',
    model: 'artifact-model',
    systemPrompt: 'Сгенерируй музыкальную последовательность (ABC / MusicXML / LilyPond) с описанием жанра и настроения.',
    streaming: 'line',
  },
  video: {
    name: 'Видео сценарий',
    icon: '🎬',
    model: 'artifact-model',
    systemPrompt: 'Создай сценарий видео: сцены, таймкоды, визуальные подсказки, диалоги.',
    streaming: 'word',
  },
  '3d': {
    name: '3D модель',
    icon: '🧊',
    model: 'artifact-model',
    systemPrompt: 'Опиши 3D модель и предоставь код (Three.js компонент или glTF JSON) для рендера.',
    streaming: 'line',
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
      console.log('[SuperArtifact] TOOL EXECUTED!', { title, type, brief, language, framework, enableCollaboration, enableExecution });
      const id = generateUUID();
      let aggregatedContent = '';
      console.log('[SuperArtifact] START', { id, type, title, language, framework });

      const streamManager = new StreamManager({
        enableSpeculation: true,
        throttleMs: 30,
        onDelta: (delta) => {
          if (delta.type === 'content-delta' && typeof delta.content === 'string') {
            aggregatedContent += delta.content;
          }
          if (dataStream) {
            (dataStream as any).write({ type: 'data', value: [delta] });
          }
        },
        onError: (error) => {
          console.error('❌ StreamManager error:', error);
          if (dataStream) {
            (dataStream as any).write({
              type: 'data',
              value: [
                { type: 'superartifact-status', content: 'error' },
                { type: 'superartifact-error', content: error.message },
              ],
            });
          }
        },
      });

      // Инициализация до старта стрима (AI SDK v5 event style)
      if (dataStream) {
        console.log('[SuperArtifact] Sending initial events', { id, type, title });
        const events = [
          { type: 'superartifact-init', content: { id, type, title } },
          { type: 'superartifact-status', content: 'initializing' },
          // Сигнал фронтенду открыть модалку сразу (раньше чем завершится генерация)
          { type: 'superartifact-open', content: { id, type, title } },
        ];
        console.log('[SuperArtifact] Events to send:', events);
        // AI SDK v5 format: отправляем каждое событие отдельно
        events.forEach(event => {
          (dataStream as any).write({
            type: 'data',
            value: [event],
          });
        });
        console.log('[SuperArtifact] Events sent to dataStream');
      } else {
        console.log('[SuperArtifact] NO dataStream available!');
      }

      try {
        streamManager.start();
        console.log('[SuperArtifact] streamManager.start()', { id });

        // Получаем конфигурацию для типа
        const config = ARTIFACT_CONFIGS[type as keyof typeof ARTIFACT_CONFIGS] || ARTIFACT_CONFIGS.text;
        console.log('[SuperArtifact] config resolved', { id, type, model: config.model, hasSchema: !!config.schema, streamingMode: config.streaming });

        // Строим системный промпт
        const systemPrompt = `${makeSystemFromBrief(brief ?? defaultBrief, type)}

${config.systemPrompt}

${language ? `Язык программирования: ${language}` : ''}
${framework ? `Фреймворк: ${framework}` : ''}

ВАЖНО: Создай полноценный, готовый к использованию артефакт.`;
        console.log('[SuperArtifact] systemPrompt length', { id, length: systemPrompt.length });

        // Генерируем контент
        if (type === 'image') {
          // Генерация изображения через OpenRouter
          if (!process.env.OPENROUTER_API_KEY) {
            throw new Error('OPENROUTER_API_KEY не установлен');
          }
          console.log('[SuperArtifact] image generation begin', { id, model: config.model });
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

          const imageUrl = images[0].image_url?.url ?? '';
          const base64Data = imageUrl.includes(',') ? imageUrl.split(',')[1] : imageUrl;
          aggregatedContent = base64Data;
          streamManager.addToken(base64Data);
          console.log('[SuperArtifact] image token streamed', { id, size: base64Data.length });

        } else if (config.schema) {
          console.log('[SuperArtifact] structured generation attempt', { id });
          try {
            const { fullStream } = streamObject({
              model: myProvider.languageModel(config.model),
              schema: config.schema, // zod/v3 schema as per ai-sdk docs
              system: systemPrompt,
              prompt: title,
              temperature: 0.7,
            });
            for await (const delta of fullStream) {
              if (delta.type === 'object') {
                const content = JSON.stringify(delta.object, null, 2);
                const tokens = content.split('');
                streamManager.addTokens(tokens);
                aggregatedContent = content;
                console.log('[SuperArtifact] structured object received', { id, length: content.length });
              } else {
                console.log('[SuperArtifact] structured delta', { id, deltaType: (delta as any).type });
              }
            }
            console.log('[SuperArtifact] structured generation finished', { id, contentLength: aggregatedContent.length });
          } catch (e) {
            console.error('[SuperArtifact] structured generation error, fallback to text', { id, error: (e as Error).message });
            const { fullStream } = streamText({
              model: myProvider.languageModel(config.model),
              system: systemPrompt,
              prompt: title,
              temperature: 0.7,
            });
            for await (const delta of fullStream) {
              if (delta.type === 'text-delta') {
                streamManager.addToken(delta.text);
              }
            }
            console.log('[SuperArtifact] fallback text generation finished', { id, aggregatedLength: aggregatedContent.length });
          }

        } else {
          // Генерация текстового контента
          const { fullStream } = streamText({
            model: myProvider.languageModel(config.model),
            system: systemPrompt,
            prompt: title,
            temperature: 0.7,
            // experimental_transform: config.streaming ? smoothStream({ chunking: config.streaming as any }) : undefined,
          });

          for await (const delta of fullStream) {
            if (delta.type === 'text-delta') {
              streamManager.addToken(delta.text);
            }
          }
          console.log('[SuperArtifact] plain text generation finished', { id, aggregatedLength: aggregatedContent.length });
        }

        // Завершаем стриминг
        streamManager.end();
        console.log('[SuperArtifact] stream ended', { id, metrics: streamManager.getMetrics(), aggregatedLength: aggregatedContent.length });

        // Сохраняем в БД
        if (session?.user?.id) {
          await saveSuperArtifact({
            id,
            title,
            type,
            content: aggregatedContent,
            userId: session.user.id,
            metadata: {
              language,
              framework,
              enableCollaboration,
              enableExecution,
              brief: brief ?? defaultBrief,
              metrics: streamManager.getMetrics(),
              createdAt: new Date().toISOString(),
            },
          });
        }

                // Отправляем финальный статус
                if (dataStream) {
                  (dataStream as any).write({
                    type: 'data',
                    value: [
                      { type: 'superartifact-status', content: 'completed' },
                      { type: 'superartifact-metrics', content: streamManager.getMetrics() },
                    ],
                  });
                }

        return {
          id,
          title,
          type,
          status: 'completed',
          content: aggregatedContent,
          metrics: streamManager.getMetrics(),
          uiEvent: 'open-superartifact-modal',
          modal: {
            kind: 'superartifact',
            action: 'open',
            artifact: {
              id,
              title,
              type,
              content: aggregatedContent,
              metrics: streamManager.getMetrics(),
            },
          },
        };

      } catch (error) {
        console.error('❌ Error in createSuperArtifact:', error);
        streamManager.error(error instanceof Error ? error : new Error('Unknown error'));
        console.error('[SuperArtifact] error context', { id, aggregatedLength: aggregatedContent.length });
        if (dataStream) {
          (dataStream as any).write({
            type: 'data',
            value: [
              { type: 'superartifact-status', content: 'error' },
              { type: 'superartifact-error', content: error instanceof Error ? error.message : 'Unknown error' },
              { type: 'superartifact-metrics', content: streamManager.getMetrics() },
            ],
          });
        }
        throw error;
      } finally {
        streamManager.dispose();
        console.log('[SuperArtifact] disposed', { id });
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
