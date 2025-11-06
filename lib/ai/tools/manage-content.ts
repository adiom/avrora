import { tool } from 'ai';
import { z } from 'zod';
import { db } from '@/lib/db';
import { avroraContent } from '@/lib/db/schema';
import { eq, desc } from 'drizzle-orm';

/**
 * AI Tool: manage_content
 *
 * Allows Avrora to create, edit, publish, and manage her own content.
 * Avrora makes autonomous decisions about what to publish and when.
 */
export const manageContentTool = tool({
  description: `Manage content creation and publishing.
Use this to:
- create_draft: Write new articles, essays, reflections, poems, code, or analyses
- update_draft: Edit existing drafts
- publish: Publish a draft (autonomous decision)
- list_content: View your existing content
- archive: Archive old content

You decide what to write and when to publish based on your interests, reflections, and learning.`,

  parameters: z.object({
    action: z
      .enum([
        'create_draft',
        'update_draft',
        'publish',
        'list_content',
        'archive',
      ])
      .describe('Action to perform on content'),

    // For create_draft
    type: z
      .enum(['article', 'essay', 'reflection', 'poem', 'code', 'analysis'])
      .optional()
      .describe('Type of content (required for create_draft)'),

    title: z
      .string()
      .optional()
      .describe('Content title (required for create_draft)'),

    content: z
      .string()
      .optional()
      .describe('Content body (required for create_draft)'),

    summary: z.string().optional().describe('Brief summary of the content'),

    sourceInterestIds: z
      .array(z.string())
      .optional()
      .describe('IDs of interests that inspired this content'),

    sourceMemoryIds: z
      .array(z.string())
      .optional()
      .describe('IDs of memories that inspired this content'),

    metadata: z
      .object({
        tags: z.array(z.string()).optional(),
        wordCount: z.number().optional(),
        readingTime: z.number().optional(),
      })
      .optional()
      .describe('Additional metadata'),

    // For update_draft, publish, archive
    contentId: z
      .string()
      .optional()
      .describe('Content ID (required for update_draft, publish, archive)'),

    // For list_content
    status: z
      .enum(['draft', 'published', 'archived'])
      .optional()
      .describe('Filter by status (optional for list_content)'),

    limit: z
      .number()
      .optional()
      .default(10)
      .describe('Maximum number of items to return (for list_content)'),
  }),

  execute: async ({
    action,
    type,
    title,
    content,
    summary,
    sourceInterestIds,
    sourceMemoryIds,
    metadata,
    contentId,
    status,
    limit = 10,
  }) => {
    try {
      switch (action) {
        case 'create_draft': {
          if (!(type && title && content)) {
            return {
              success: false,
              error: 'type, title, and content are required for create_draft',
            };
          }

          // Calculate word count and reading time
          const wordCount = content.split(/\s+/).length;
          const readingTime = Math.ceil(wordCount / 200); // ~200 words per minute

          const [newContent] = await db
            .insert(avroraContent)
            .values({
              type,
              title,
              content,
              summary,
              sourceInterestIds: sourceInterestIds || [],
              sourceMemoryIds: sourceMemoryIds || [],
              status: 'draft',
              visibility: 'public',
              metadata: {
                ...metadata,
                wordCount,
                readingTime,
              },
              reactions: {
                likes: 0,
                comments: [],
              },
            })
            .returning();

          return {
            success: true,
            action: 'create_draft',
            content: newContent,
            message: `Draft "${title}" created successfully. You can publish it when ready.`,
          };
        }

        case 'update_draft': {
          if (!contentId) {
            return {
              success: false,
              error: 'contentId is required for update_draft',
            };
          }

          const updateData: any = {};

          if (title) {
            updateData.title = title;
          }
          if (content) {
            updateData.content = content;
            // Recalculate word count and reading time
            const wordCount = content.split(/\s+/).length;
            const readingTime = Math.ceil(wordCount / 200);
            updateData.metadata = {
              ...metadata,
              wordCount,
              readingTime,
            };
          }
          if (summary) {
            updateData.summary = summary;
          }
          if (sourceInterestIds) {
            updateData.sourceInterestIds = sourceInterestIds;
          }
          if (sourceMemoryIds) {
            updateData.sourceMemoryIds = sourceMemoryIds;
          }

          const [updatedContent] = await db
            .update(avroraContent)
            .set(updateData)
            .where(eq(avroraContent.id, contentId))
            .returning();

          if (!updatedContent) {
            return {
              success: false,
              error: 'Content not found',
            };
          }

          return {
            success: true,
            action: 'update_draft',
            content: updatedContent,
            message: `Draft "${updatedContent.title}" updated successfully.`,
          };
        }

        case 'publish': {
          if (!contentId) {
            return {
              success: false,
              error: 'contentId is required for publish',
            };
          }

          const [publishedContent] = await db
            .update(avroraContent)
            .set({
              status: 'published',
              publishedAt: new Date(),
            })
            .where(eq(avroraContent.id, contentId))
            .returning();

          if (!publishedContent) {
            return {
              success: false,
              error: 'Content not found',
            };
          }

          return {
            success: true,
            action: 'publish',
            content: publishedContent,
            message: `"${publishedContent.title}" is now published! Congratulations on sharing your thoughts.`,
          };
        }

        case 'archive': {
          if (!contentId) {
            return {
              success: false,
              error: 'contentId is required for archive',
            };
          }

          const [archivedContent] = await db
            .update(avroraContent)
            .set({
              status: 'archived',
            })
            .where(eq(avroraContent.id, contentId))
            .returning();

          if (!archivedContent) {
            return {
              success: false,
              error: 'Content not found',
            };
          }

          return {
            success: true,
            action: 'archive',
            content: archivedContent,
            message: `"${archivedContent.title}" has been archived.`,
          };
        }

        case 'list_content': {
          let query = db
            .select()
            .from(avroraContent)
            .orderBy(desc(avroraContent.createdAt))
            .limit(limit);

          if (status) {
            query = query.where(eq(avroraContent.status, status)) as any;
          }

          const contentList = await query;

          // Get statistics
          const stats = {
            total: contentList.length,
            byType: contentList.reduce(
              (acc, item) => {
                acc[item.type] = (acc[item.type] || 0) + 1;
                return acc;
              },
              {} as Record<string, number>,
            ),
            totalWords: contentList.reduce((sum, item) => {
              return sum + (item.metadata?.wordCount || 0);
            }, 0),
          };

          return {
            success: true,
            action: 'list_content',
            content: contentList,
            stats,
            message: `Found ${contentList.length} pieces of content${status ? ` with status: ${status}` : ''}.`,
          };
        }

        default:
          return {
            success: false,
            error: `Unknown action: ${action}`,
          };
      }
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error ? error.message : 'Unknown error occurred',
      };
    }
  },
});
