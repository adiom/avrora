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
    inputSchema: z.object({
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
      content: z
        .string()
        .optional()
        .describe('Содержимое артефакта (если уже готово)'),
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
        .describe('Инструкции для генерации контента'),
      language: z
        .string()
        .optional()
        .describe('Язык программирования для code артефактов'),
      enableCollaboration: z.boolean().optional(),
      enableExecution: z.boolean().optional(),
      metadata: z
        .record(z.any())
        .optional()
        .describe('Дополнительные метаданные'),
    }),
    execute: async (args) => {
      try {
        const {
          type,
          title,
          content: providedContent,
          brief,
          language,
          metadata,
        } = args;
        const id = generateUUID();

        // Генерируем контент на основе brief если он не предоставлен
        let content = providedContent || '';

        if (!content && brief) {
          // Простая заглушка для контента на основе brief
          const _briefText = JSON.stringify(brief, null, 2);
          content = `# ${title}\n\n## Описание\n\n${brief.goal || 'Документ создан с помощью SuperArtifact'}\n\n## Детали\n\n- Аудитория: ${brief.audience || 'Общая'}\n- Тон: ${brief.tone || 'Профессиональный'}\n\n## Контент\n\n[Здесь будет основное содержимое документа]\n\n---\n*Создано с помощью SuperArtifact*`;
        }

        // Маппинг типов SuperArtifact на ArtifactKind из схемы БД
        const typeMapping: Record<string, string> = {
          text: 'text',
          code: 'code',
          image: 'image',
          table: 'sheet',
          react: 'code',
          python: 'code',
          node: 'code',
          diagram: 'image',
          music: 'text',
          video: 'text',
          '3d': 'code',
        };

        const dbKind = typeMapping[type] || 'text';

        // Сохраняем в БД
        await saveSuperArtifact({
          id,
          title,
          type: dbKind,
          content,
          userId: session.user.id,
          metadata: {
            ...metadata,
            originalType: type, // Сохраняем оригинальный тип
            language,
            brief,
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
          error:
            error instanceof Error
              ? error.message
              : 'Не удалось создать SuperArtifact',
        };
      }
    },
  });
