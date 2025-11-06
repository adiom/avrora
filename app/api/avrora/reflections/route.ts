import { type NextRequest, NextResponse } from 'next/server';
import { auth } from '@/app/(auth)/auth';
import { db } from '@/lib/db';
import { avroraReflectionSession } from '@/lib/db/schema';
import { desc, eq } from 'drizzle-orm';

/**
 * GET /api/avrora/reflections
 * Получить историю рефлексий Avrora
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get query params
    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get('status') || 'completed';
    const limit = Number.parseInt(searchParams.get('limit') || '20', 10);

    // Build query
    const reflections = await db
      .select()
      .from(avroraReflectionSession)
      .where(
        eq(
          avroraReflectionSession.status,
          status as 'in_progress' | 'completed',
        ),
      )
      .orderBy(desc(avroraReflectionSession.startedAt))
      .limit(limit);

    return NextResponse.json({
      reflections,
      total: reflections.length,
    });
  } catch (error) {
    console.error('Error fetching Avrora reflections:', error);
    return NextResponse.json(
      { error: 'Failed to fetch reflections' },
      { status: 500 },
    );
  }
}
