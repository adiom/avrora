import { NextResponse } from 'next/server';
import { auth } from '@/app/(auth)/auth';
import { getInterestStats } from '@/lib/avrora/interest-evolution';
import { getReflectionStats } from '@/lib/avrora/reflection-triggers';
import { db } from '@/lib/db';
import { avroraContent, avroraMemory } from '@/lib/db/schema';
import { count, sql } from 'drizzle-orm';

/**
 * GET /api/avrora/stats
 * Получить общую статистику Avrora
 */
export async function GET() {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get stats from different systems
    const [interestStats, reflectionStats, contentStats, memoryStats] =
      await Promise.all([
        getInterestStats(),
        getReflectionStats(),

        // Content stats
        db
          .select({
            total: count(),
            published: count(
              sql`CASE WHEN ${avroraContent.status} = 'published' THEN 1 END`,
            ),
            drafts: count(
              sql`CASE WHEN ${avroraContent.status} = 'draft' THEN 1 END`,
            ),
          })
          .from(avroraContent)
          .then((r) => r[0]),

        // Memory stats
        db
          .select({
            total: count(),
            withEmbeddings: count(
              sql`CASE WHEN ${avroraMemory.embedding} IS NOT NULL THEN 1 END`,
            ),
          })
          .from(avroraMemory)
          .then((r) => r[0]),
      ]);

    return NextResponse.json({
      interests: interestStats,
      reflections: reflectionStats,
      content: contentStats,
      memory: memoryStats,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error fetching Avrora stats:', error);
    return NextResponse.json(
      { error: 'Failed to fetch stats' },
      { status: 500 },
    );
  }
}
