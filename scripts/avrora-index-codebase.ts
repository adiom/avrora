#!/usr/bin/env tsx

/**
 * Avrora Codebase Indexer
 *
 * Indexes the codebase for Avrora's knowledge:
 * - Reads key files (schema, routes, components, tools)
 * - Creates structured summaries
 * - Stores in AvroraMemory with embeddings
 * - Enables Avrora to understand her own code
 */

import { db } from '@/lib/db';
import { avroraMemory } from '@/lib/db/schema';
import { embed } from 'ai';
import { openai } from '@ai-sdk/openai';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { eq } from 'drizzle-orm';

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

async function generateEmbedding(text: string): Promise<number[]> {
  try {
    const { embedding } = await embed({
      model: openai.embedding('text-embedding-3-small'),
      value: text,
    });
    return embedding;
  } catch (error) {
    console.error('❌ Error generating embedding:', error);
    throw error;
  }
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

async function indexFile(filePath: string): Promise<void> {
  const content = await readFile(filePath);
  if (!content) {
    return;
  }

  // Create summary
  const summary = content.substring(0, 500); // First 500 chars
  const lines = content.split('\n').length;
  const size = content.length;

  // Extract key info
  const hasExport = /export\s+(function|const|class|interface|type)/.test(
    content,
  );
  const hasAI = /vercel\/ai|ai-sdk|streamText|generateText/.test(content);
  const hasDB = /drizzle-orm|@\/lib\/db/.test(content);

  const category = hasAI ? 'knowledge' : hasDB ? 'pattern' : 'insight';

  // Create memory entry
  const memoryContent = `
File: ${filePath}
Lines: ${lines} | Size: ${size} bytes
Exports: ${hasExport ? 'Yes' : 'No'}
AI SDK: ${hasAI ? 'Yes' : 'No'}
Database: ${hasDB ? 'Yes' : 'No'}

Summary:
${summary}
  `.trim();

  try {
    // Check if already indexed
    const existing = await db
      .select()
      .from(avroraMemory)
      .where(eq(avroraMemory.content, memoryContent))
      .limit(1);

    if (existing.length > 0) {
      return;
    }

    // Generate embedding
    const embedding = await generateEmbedding(memoryContent);

    // Insert into database
    await db.insert(avroraMemory).values({
      category,
      content: memoryContent,
      importance: 7, // Default importance for codebase knowledge
      embedding,
      metadata: {
        source: 'codebase_indexer',
        filePath,
        lines,
        size,
      },
      createdAt: new Date(),
    });
  } catch (error) {
    console.error(`  ❌ Error indexing ${filePath}:`, error);
  }
}

async function main() {
  for (const filePath of IMPORTANT_FILES) {
    await indexFile(filePath);
  }
  for (const dir of IMPORTANT_DIRECTORIES) {
    const files = await scanDirectory(dir.path, dir.pattern);

    for (const filePath of files) {
      if (!IMPORTANT_FILES.includes(filePath)) {
        await indexFile(filePath);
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
