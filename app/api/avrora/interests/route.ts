import { type NextRequest, NextResponse } from 'next/server';
import { auth } from '@/app/(auth)/auth';
import { db } from '@/lib/db';
import { avroraInterests } from '@/lib/db/schema';
import { desc, eq } from 'drizzle-orm';

/**
 * GET /api/avrora/interests
 * Получить список интересов Avrora
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get query params
    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get('status') || 'active';
    const limit = Number.parseInt(searchParams.get('limit') || '50', 10);
    const category = searchParams.get('category');

    // Build query
    let query = db
      .select()
      .from(avroraInterests)
      .where(eq(avroraInterests.status, status as 'active' | 'archived'))
      .orderBy(desc(avroraInterests.interestLevel))
      .limit(limit);

    // Add category filter if specified
    if (category) {
      query = query.where(eq(avroraInterests.category, category));
    }

    const interests = await query;

    return NextResponse.json({
      interests,
      total: interests.length,
    });
  } catch (error) {
    console.error('Error fetching Avrora interests:', error);
    return NextResponse.json(
      { error: 'Failed to fetch interests' },
      { status: 500 },
    );
  }
}
