import { tool } from 'ai';
import { z } from 'zod';

/**
 * AI Tool: explore_codebase
 *
 * Allows Avrora to read code from the project via MCP filesystem.
 * This gives Avrora understanding of her own architecture and code.
 */
export const exploreCodebaseTool = tool({
  description: `Explore the codebase to understand architecture, read files, search for patterns.
Use this to learn about your own code structure, understand implementations, or research specific features.
Available operations:
- read_file: Read content of a specific file
- list_directory: List files in a directory
- search_content: Search for text patterns in files
- analyze_structure: Get overview of project structure`,

  parameters: z.object({
    operation: z
      .enum([
        'read_file',
        'list_directory',
        'search_content',
        'analyze_structure',
      ])
      .describe('Operation to perform on the codebase'),

    path: z
      .string()
      .optional()
      .describe(
        'File or directory path (relative to project root). Required for read_file and list_directory',
      ),

    searchPattern: z
      .string()
      .optional()
      .describe(
        'Search pattern (regex or plain text). Required for search_content',
      ),

    searchPath: z
      .string()
      .optional()
      .describe(
        'Directory to search in (default: entire project). Used with search_content',
      ),

    recursive: z
      .boolean()
      .optional()
      .default(true)
      .describe('Whether to search recursively in subdirectories'),
  }),

  execute: async ({
    operation,
    path,
    searchPattern,
    searchPath,
    recursive,
  }) => {
    const projectRoot = process.cwd();

    try {
      switch (operation) {
        case 'read_file': {
          if (!path) {
            return {
              success: false,
              error: 'path parameter is required for read_file operation',
            };
          }

          // Import fs dynamically to avoid module issues
          const fs = await import('node:fs/promises');
          const pathModule = await import('node:path');

          const fullPath = pathModule.join(projectRoot, path);

          // Security: Ensure path is within project root
          const resolvedPath = pathModule.resolve(fullPath);
          if (!resolvedPath.startsWith(projectRoot)) {
            return {
              success: false,
              error: 'Access denied: path must be within project directory',
            };
          }

          const content = await fs.readFile(resolvedPath, 'utf-8');

          return {
            success: true,
            operation: 'read_file',
            path,
            content,
            lines: content.split('\n').length,
            size: content.length,
          };
        }

        case 'list_directory': {
          if (!path) {
            return {
              success: false,
              error: 'path parameter is required for list_directory operation',
            };
          }

          const fs = await import('node:fs/promises');
          const pathModule = await import('node:path');

          const fullPath = pathModule.join(projectRoot, path);
          const resolvedPath = pathModule.resolve(fullPath);

          if (!resolvedPath.startsWith(projectRoot)) {
            return {
              success: false,
              error: 'Access denied: path must be within project directory',
            };
          }

          const entries = await fs.readdir(resolvedPath, {
            withFileTypes: true,
          });

          const files = entries.filter((e) => e.isFile()).map((e) => e.name);

          const directories = entries
            .filter((e) => e.isDirectory())
            .map((e) => e.name);

          return {
            success: true,
            operation: 'list_directory',
            path,
            files,
            directories,
            total: entries.length,
          };
        }

        case 'search_content': {
          if (!searchPattern) {
            return {
              success: false,
              error:
                'searchPattern parameter is required for search_content operation',
            };
          }

          const fs = await import('node:fs/promises');
          const pathModule = await import('node:path');

          const searchDir = searchPath
            ? pathModule.join(projectRoot, searchPath)
            : projectRoot;

          const results: Array<{
            file: string;
            line: number;
            content: string;
          }> = [];

          // Simple recursive file search
          async function searchInDirectory(dir: string) {
            const entries = await fs.readdir(dir, { withFileTypes: true });

            for (const entry of entries) {
              const fullPath = pathModule.join(dir, entry.name);

              // Skip node_modules, .git, .next, etc.
              if (
                entry.name === 'node_modules' ||
                entry.name === '.git' ||
                entry.name === '.next' ||
                entry.name === 'dist' ||
                entry.name === 'build'
              ) {
                continue;
              }

              if (entry.isDirectory() && recursive) {
                await searchInDirectory(fullPath);
              } else if (
                entry.isFile() &&
                (entry.name.endsWith('.ts') ||
                  entry.name.endsWith('.tsx') ||
                  entry.name.endsWith('.js') ||
                  entry.name.endsWith('.jsx') ||
                  entry.name.endsWith('.md'))
              ) {
                try {
                  const content = await fs.readFile(fullPath, 'utf-8');
                  const lines = content.split('\n');

                  const regex = new RegExp(searchPattern, 'gi');

                  lines.forEach((line, index) => {
                    if (regex.test(line)) {
                      results.push({
                        file: fullPath.replace(`${projectRoot}/`, ''),
                        line: index + 1,
                        content: line.trim(),
                      });
                    }
                  });
                } catch (_err) {
                  // Skip files that can't be read
                }
              }
            }
          }

          await searchInDirectory(searchDir);

          return {
            success: true,
            operation: 'search_content',
            pattern: searchPattern,
            searchPath: searchPath || '/',
            matches: results.slice(0, 50), // Limit to first 50 results
            totalMatches: results.length,
          };
        }

        case 'analyze_structure': {
          // Provide a high-level overview of the project structure
          return {
            success: true,
            operation: 'analyze_structure',
            structure: {
              projectName: 'Aurora 2 (avrora.click)',
              type: 'Next.js 16 + TypeScript + Vercel AI SDK v5',

              mainDirectories: [
                {
                  name: 'app/',
                  description: 'Next.js App Router pages and API routes',
                  subdirs: [
                    '(auth)',
                    '(chat)',
                    '(telegram)',
                    'profile',
                    'avrora',
                    'areas',
                  ],
                },
                {
                  name: 'lib/',
                  description: 'Core business logic, AI system, database',
                  subdirs: ['ai', 'db', 'telegram', 'actions', 'utils'],
                },
                {
                  name: 'components/',
                  description: 'React UI components',
                  subdirs: ['chat', 'profile', 'ui', 'admin'],
                },
                {
                  name: 'scripts/',
                  description: 'Utility scripts (Telegram bot, migrations)',
                },
              ],

              keyFiles: [
                {
                  path: 'lib/db/schema.ts',
                  purpose: 'Database schema (Drizzle ORM)',
                },
                {
                  path: 'lib/ai/providers.ts',
                  purpose: 'AI model provider configuration',
                },
                {
                  path: 'lib/ai/prompts/core.ts',
                  purpose: 'Avrora personality and prompts',
                },
                {
                  path: 'lib/ai/tools/',
                  purpose: 'AI tools (memory, content, etc.)',
                },
                {
                  path: 'middleware.ts',
                  purpose: 'Authentication and routing',
                },
              ],

              techStack: [
                'Next.js 16 (canary)',
                'React 19',
                'TypeScript',
                'Vercel AI SDK v5',
                'Drizzle ORM',
                'PostgreSQL',
                'Telegram Bot API',
                'OpenRouter / Ollama / Perplexity',
              ],
            },
          };
        }

        default:
          return {
            success: false,
            error: `Unknown operation: ${operation}`,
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
