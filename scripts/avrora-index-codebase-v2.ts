#!/usr/bin/env tsx

/**
 * Avrora Codebase Indexer v2
 *
 * Improved version with:
 * - Centralized embedding generation (uses lib/ai/embeddings.ts)
 * - Smart chunking by functions/classes
 * - Metadata extraction
 * - Duplicate prevention
 */

import { db } from '@/lib/db';
import { avroraMemory } from '@/lib/db/schema';
import { generateEmbedding } from '@/lib/ai/embeddings';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { sql } from 'drizzle-orm';

const PROJECT_ROOT = process.cwd();

// Files to index
const IMPORTANT_FILES = [
  // Database
  'lib/db/schema.ts',
  'lib/db/queries.ts',
  'lib/db/migrate.ts',

  // AI System
  'lib/ai/providers.ts',
  'lib/ai/models.ts',
  'lib/ai/prompts/core.ts',
  'lib/ai/prompts/telegram.ts',

  // AI Tools
  'lib/ai/tools/avrora-memory.ts',
  'lib/ai/tools/manage-content.ts',
  'lib/ai/tools/explore-codebase.ts',
  'lib/ai/tools/admin-request.ts',

  // Avrora System
  'lib/avrora/interest-evolution.ts',
  'lib/avrora/reflection-triggers.ts',
  'lib/avrora/area-decision-making.ts',

  // Main Routes
  'app/(chat)/page.tsx',
  'app/(chat)/chat/[id]/page.tsx',
  'app/profile/page.tsx',
  'app/avrora/page.tsx',

  // API Routes
  'app/(chat)/api/chat/route.ts',
  'app/(telegram)/api/bot/route.ts',
];

// Directories to scan
const IMPORTANT_DIRECTORIES = [
  { path: 'lib/ai/tools', pattern: /\.ts$/ },
  { path: 'lib/avrora', pattern: /\.ts$/ },
  { path: 'components/chat', pattern: /\.tsx$/ },
  { path: 'app/(chat)/api', pattern: /route\.ts$/ },
];

interface CodeChunk {
  content: string;
  type: 'file' | 'function' | 'class' | 'interface' | 'type';
  name?: string;
  filePath: string;
  startLine?: number;
  endLine?: number;
}

async function readFile(filePath: string): Promise<string | null> {
  try {
    const fullPath = path.join(PROJECT_ROOT, filePath);
    const content = await fs.readFile(fullPath, 'utf-8');
    return content;
  } catch (_error) {
    console.warn(`⚠️  Could not read ${filePath}`);
    return null;
  }
}

async function scanDirectory(
  dirPath: string,
  pattern: RegExp,
): Promise<string[]> {
  const files: string[] = [];

  try {
    const fullPath = path.join(PROJECT_ROOT, dirPath);
    const entries = await fs.readdir(fullPath, { withFileTypes: true });

    for (const entry of entries) {
      if (entry.isFile() && pattern.test(entry.name)) {
        files.push(path.join(dirPath, entry.name));
      } else if (entry.isDirectory()) {
        const subFiles = await scanDirectory(
          path.join(dirPath, entry.name),
          pattern,
        );
        files.push(...subFiles);
      }
    }
  } catch (_error) {
    console.warn(`⚠️  Could not scan ${dirPath}`);
  }

  return files;
}

/**
 * Extract code chunks from file content
 * Splits by functions, classes, interfaces, etc.
 */
function extractCodeChunks(content: string, filePath: string): CodeChunk[] {
  const chunks: CodeChunk[] = [];
  const _lines = content.split('\n');

  // Extract exports (functions, classes, interfaces, types)
  const exportRegex =
    /export\s+(async\s+)?(function|const|class|interface|type|enum)\s+(\w+)/g;
  let match: RegExpExecArray | null;

  while ((match = exportRegex.exec(content)) !== null) {
    const type = match[2] as 'function' | 'class' | 'interface' | 'type';
    const name = match[3];
    const startIndex = match.index;

    // Find end of this declaration
    let endIndex = startIndex + 500; // Default chunk size
    let depth = 0;
    let foundStart = false;

    for (let i = startIndex; i < content.length && i < startIndex + 3000; i++) {
      const char = content[i];
      if (char === '{') {
        foundStart = true;
        depth++;
      } else if (char === '}') {
        depth--;
        if (foundStart && depth === 0) {
          endIndex = i + 1;
          break;
        }
      }
    }

    const chunkContent = content.substring(startIndex, endIndex);
    const startLine = content.substring(0, startIndex).split('\n').length;
    const endLine = content.substring(0, endIndex).split('\n').length;

    chunks.push({
      content: chunkContent.trim(),
      type,
      name,
      filePath,
      startLine,
      endLine,
    });
  }

  // If no chunks found, treat whole file as one chunk
  if (chunks.length === 0) {
    chunks.push({
      content: content.substring(0, 2000), // First 2000 chars
      type: 'file',
      filePath,
    });
  }

  return chunks;
}

async function indexChunk(chunk: CodeChunk): Promise<void> {
  // Create summary for memory
  const summary = chunk.content.substring(0, 300);
  const lines = chunk.content.split('\n').length;

  const memoryContent = `
File: ${chunk.filePath}${chunk.startLine ? `:${chunk.startLine}-${chunk.endLine}` : ''}
Type: ${chunk.type}${chunk.name ? ` (${chunk.name})` : ''}
Lines: ${lines}

Code:
${summary}${chunk.content.length > 300 ? '\n...' : ''}
  `.trim();

  try {
    // Check if already indexed (by content hash)
    const contentHash = Buffer.from(memoryContent)
      .toString('base64')
      .substring(0, 50);
    const existing = await db
      .select()
      .from(avroraMemory)
      .where(sql`${avroraMemory.metadata}->>'contentHash' = ${contentHash}`)
      .limit(1);

    if (existing.length > 0) {
      return; // Already indexed
    }

    // Generate embedding using centralized function
    const { embedding } = await generateEmbedding(memoryContent);

    // Insert into database
    await db.insert(avroraMemory).values({
      category: 'knowledge',
      content: memoryContent,
      importance: chunk.type === 'file' ? 5 : 7, // Functions/classes more important
      embedding,
      metadata: {
        source: 'codebase_indexer_v2',
        filePath: chunk.filePath,
        type: chunk.type,
        name: chunk.name,
        startLine: chunk.startLine,
        endLine: chunk.endLine,
        contentHash,
      },
      createdAt: new Date(),
    });
  } catch (error) {
    console.error('    ❌ Error indexing chunk:', error);
  }
}

async function indexFile(filePath: string): Promise<void> {
  const content = await readFile(filePath);
  if (!content) {
    return;
  }

  // Extract code chunks
  const chunks = extractCodeChunks(content, filePath);

  // Index each chunk
  for (const chunk of chunks) {
    await indexChunk(chunk);
  }
}

async function main() {
  let _totalChunks = 0;
  for (const filePath of IMPORTANT_FILES) {
    await indexFile(filePath);
    _totalChunks++;
  }
  for (const dir of IMPORTANT_DIRECTORIES) {
    const files = await scanDirectory(dir.path, dir.pattern);

    for (const filePath of files) {
      if (!IMPORTANT_FILES.includes(filePath)) {
        await indexFile(filePath);
        _totalChunks++;
      }
    }
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('❌ Fatal error:', error);
    process.exit(1);
  });
