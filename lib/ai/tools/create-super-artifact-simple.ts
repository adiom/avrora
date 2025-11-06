/**
 * AI Tool для создания SuperArtifact
 *
 * Временная упрощённая версия без стриминга
 * для исправления ошибок с dataStream
 */

import { tool } from 'ai';
import { z } from 'zod';
import type { Session } from 'next-auth';
import { saveSuperArtifact } from '@/lib/db/queries';
import { generateUUID } from '@/lib/utils';

interface CreateSuperArtifactProps {
  session: Session;
  dataStream?: any;
  defaultBrief?: string;
}

export const createSuperArtifact = ({
  session,
  dataStream,
  defaultBrief,
}: CreateSuperArtifactProps) =>
  tool({
    description: `
Создаёт SuperArtifact - передовую систему для создания и управления контентом.

Поддерживаемые типы:
- text: Текстовый документ с форматированием
- code: Код с выполнением (JavaScript, TypeScript, Python и др.)
- image: Изображение
- table: Таблица данных
- react: React компонент
- python: Python скрипт
- node: Node.js приложение
- diagram: Диаграммы
- music: Музыка
- video: Видео
- 3d: 3D модели

Особенности:
- Git-подобное версионирование
- AI suggestions для улучшений
- Безопасное выполнение кода
`,
    parameters: z.object({
      type: z
        .enum([
          'text',
          'code',
          'image',
          'table',
          'react',
          'python',
          'node',
          'diagram',
          'music',
          'video',
          '3d',
        ])
        .describe('Тип артефакта'),
      title: z.string().describe('Заголовок артефакта'),
      content: z.string().describe('Содержимое артефакта'),
      language: z
        .string()
        .optional()
        .describe('Язык программирования для code артефактов'),
      metadata: z
        .record(z.any())
        .optional()
        .describe('Дополнительные метаданные'),
    }),
    execute: async (args) => {
      try {
        const { type, title, content, language, metadata } = args;
        const id = generateUUID();

        // Сохраняем в БД
        await saveSuperArtifact({
          id,
          title,
          type: type as string,
          content,
          userId: session.user.id,
          metadata: {
            ...metadata,
            language,
            createdAt: new Date().toISOString(),
            version: '1.0.0',
            versions: [],
            suggestions: [],
          },
          visibility: 'private',
        });

        // Возвращаем результат
        return {
          id,
          type,
          title,
          content,
          language,
          url: `/superartifact/${id}`,
          message: `✨ SuperArtifact "${title}" (${type}) создан успешно!`,
          features: [
            'Версионирование изменений',
            'AI suggestions',
            type === 'code' ? 'Выполнение кода' : null,
            'Экспорт в разные форматы',
          ].filter(Boolean),
        };
      } catch (error) {
        console.error('❌ Error creating SuperArtifact:', error);
        return {
          error: error instanceof Error ? error.message : 'Не удалось создать SuperArtifact',
        };
      }
    },
  });